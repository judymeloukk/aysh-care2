// Shared helpers for the API tests: the Express app without Next.js, logged-in agents, and fresh test data.
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../../server/app";
import { AccountService } from "../../server/services/account.service";

export const app = createApp();
export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "AyshDemo2026";
export type Agent = ReturnType<typeof request.agent>;

let n = 0;
export const uniq = () => `${Date.now().toString(36)}${(n++).toString(36)}${Math.floor(Math.random() * 1e4)}`;

export async function agentFor(email: string, password = DEMO_PASSWORD): Promise<Agent> {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/login").send({ email, password });
  expect(res.status, `log-in as ${email}: ${JSON.stringify(res.body)}`).toBe(200);
  return agent;
}

export const admin = () => agentFor("admin@ayshcare.test");
export const pharmacist = () => agentFor("pharmacist@ayshcare.test");

/** An active customer with one delivery address. */
export async function newCustomer() {
  const email = `test-${uniq()}@ayshcare.test`;
  const password = "Passw0rd1";
  await new AccountService().createUser({ fullName: "Test Customer", email, phone: "01012345678", password, role: "CUSTOMER", active: true });
  const agent = await agentFor(email, password);
  const addr = await agent.post("/api/v1/account/addresses").send({ street: "1 Test Street", city: "Cairo", phone: "01012345678" });
  expect(addr.status).toBe(201);
  return { agent, email, password, addressId: addr.body.id as number };
}

/** A product created through the admin API with its own stock, so tests never drain the seeded catalogue. */
export async function newProduct(
  adminAgent: Agent,
  opts: { rx?: boolean; stock?: number; price?: string; name?: string; ingredients?: string; strength?: string; form?: string } = {},
) {
  const cats = await request(app).get("/api/v1/categories");
  const name = opts.name ?? `Test medicine ${uniq()}`;
  const res = await adminAgent
    .post("/api/v1/admin/products")
    .field("name", name)
    .field("categoryId", String(cats.body.items[0].id))
    .field("price", opts.price ?? "50.00")
    .field("initialStock", String(opts.stock ?? 20))
    .field("reorderLevel", "2")
    .field("expiryDate", `${new Date().getFullYear() + 2}-01-31`)
    .field("dosageForm", opts.form ?? "Tablet")
    .field("activeIngredients", opts.ingredients ?? "")
    .field("strength", opts.strength ?? "")
    .field("requiresPrescription", opts.rx ? "true" : "false");
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return { id: res.body.id as number, name };
}

/** A tiny valid PNG used as a prescription upload. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
