/**
 * Prisma client (parameterised queries only — NFR-014) over node-postgres via the Prisma 7 driver adapter.
 * `Tx` is the transaction client: services pass it down so that one business action commits or rolls back
 * as a unit (NFR-006), like db.transaction() in the Flask version.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";
import { config } from "./config";

export type Db = PrismaClient;
export type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

let client: PrismaClient | undefined;

export function db(): PrismaClient {
  if (!client) {
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.databaseUrl }) });
  }
  return client;
}

export async function disconnect(): Promise<void> {
  if (client) await client.$disconnect();
  client = undefined;
}

/**
 * Unit of work: one database transaction plus actions to run only after it commits (e-mails, WebSocket events).
 * Mirrors db.transaction()/after_commit() of the Flask version (FR-081, NFR-026): a notification can never be
 * sent for a change that was rolled back, and a failed notification never rolls the change back.
 */
export interface Uow {
  tx: Tx;
  afterCommit(action: () => unknown): void;
}

export async function transaction<T>(fn: (uow: Uow) => Promise<T>): Promise<T> {
  const actions: Array<() => unknown> = [];
  const result = await db().$transaction(
    (tx) => fn({ tx, afterCommit: (a) => void actions.push(a) }),
    { timeout: 15_000, maxWait: 10_000 },
  );
  for (const action of actions) {
    try {
      await action();
    } catch (err) {
      console.error("after-commit action failed", err);
    }
  }
  return result;
}
