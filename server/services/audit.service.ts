/** Audit log for products, categories, stock, users and settings (FR-074, NFR-033). Call inside the same transaction. */
import type { Tx } from "../db";
import { db } from "../db";

const dump = (v: unknown): string | null => (v == null ? null : JSON.stringify(v, (_k, val) => (typeof val === "bigint" ? String(val) : val)));

export function recordAudit(
  tx: Tx,
  userId: number | null,
  entityType: string,
  entityId: number | null,
  action: string,
  oldValue?: unknown,
  newValue?: unknown,
) {
  return tx.auditLog.create({
    data: { userId, entityType, entityId, action, oldValue: dump(oldValue), newValue: dump(newValue) },
  });
}

export async function recentAudit(page: number, pageSize: number, entityType?: string) {
  const where = entityType ? { entityType } : {};
  const [total, items] = await Promise.all([
    db().auditLog.count({ where }),
    db().auditLog.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { fullName: true, role: true } } },
    }),
  ]);
  return { total, items };
}
