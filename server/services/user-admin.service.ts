/**
 * UserAdminService — registered users and business settings (UC-12; FR-015..FR-017, FR-082, NFR-030, MOD-01/MOD-09).
 * Admin role. Admin can also create pharmacist (staff) accounts — the third role required by the web capstone.
 */
import { db, transaction } from "../db";
import { NotFoundError, ValidationError } from "../domain/errors";
import { passwordProblems } from "../domain/rules";
import * as v from "../lib/validation";
import { SettingsRepository } from "../repositories/settings.repository";
import type { Role } from "../generated/prisma/enums";
import { AccountService } from "./account.service";
import { recordAudit } from "./audit.service";
import { SessionService } from "./session.service";

export const SETTINGS: Record<string, { label: string; kind: "money" | "int"; min: number; max: number }> = {
  delivery_fee: { label: "Delivery fee (EGP)", kind: "money", min: 0, max: 100_000 },
  free_delivery_threshold: { label: "Free delivery from subtotal (EGP)", kind: "money", min: 0, max: 100_000_000 },
  default_reorder_level: { label: "Default reorder level (units)", kind: "int", min: 0, max: 100_000 },
  max_qty_per_product: { label: "Maximum units per product per order (1-10)", kind: "int", min: 1, max: 10 }, // BR-4
};

const ROLES: Role[] = ["CUSTOMER", "PHARMACIST", "ADMIN"];

export class UserAdminService {
  /** FR-015: name, e-mail, phone, registration date, number of orders and status; search; paginated. */
  async list(opts: { keyword?: string; role?: string; status?: string; page: number; pageSize: number }) {
    const kw = opts.keyword?.trim().slice(0, 100);
    const where = {
      AND: [
        opts.role && (ROLES as string[]).includes(opts.role) ? { role: opts.role as Role } : {},
        opts.status === "active" ? { isActive: true } : opts.status === "inactive" ? { isActive: false } : {},
        kw
          ? {
              OR: [
                { fullName: { contains: kw, mode: "insensitive" as const } },
                { email: { contains: kw, mode: "insensitive" as const } },
                { phone: { contains: kw } },
              ],
            }
          : {},
      ],
    };
    const [total, items] = await Promise.all([
      db().user.count({ where }),
      db().user.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (opts.page - 1) * opts.pageSize,
        take: opts.pageSize,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          lockedUntil: true,
          createdAt: true,
          _count: { select: { orders: true } },
        },
      }),
    ]);
    return { total, items };
  }

  /** FR-016: user's details and order history. */
  async details(userId: number) {
    const user = await db().user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        lockedUntil: true,
        createdAt: true,
        addresses: { orderBy: { isDefault: "desc" } },
        orders: { orderBy: [{ orderDate: "desc" }, { id: "desc" }], take: 50 },
      },
    });
    if (!user) throw new NotFoundError("User");
    return user;
  }

  /** FR-017: activate/deactivate. Deactivation ends the user's sessions at once. Admins cannot lock themselves out. */
  async setActive(userId: number, active: boolean, adminId: number) {
    if (userId === adminId) throw new ValidationError({ user: "You cannot deactivate your own account." });
    const user = await db().user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("User");
    await transaction(async ({ tx }) => {
      await tx.user.update({ where: { id: userId }, data: { isActive: active, failedLoginCount: 0, lockedUntil: null } });
      await recordAudit(tx, adminId, "USER", userId, active ? "ACTIVATE" : "DEACTIVATE", { is_active: user.isActive }, { is_active: active });
    });
    if (!active) await new SessionService().revokeAllForUser(userId);
  }

  /** Create a pharmacist or admin account (active at once; no self-registration for staff). */
  async createStaff(body: Record<string, unknown>, adminId: number) {
    const errors: v.Errors = {};
    const fullName = v.requireText(errors, "fullName", body.fullName, "Enter the full name.", 100);
    const email = v.email(errors, body.email);
    const phone = v.phone(errors, body.phone, "phone", false);
    const role = body.role as Role;
    if (role !== "PHARMACIST" && role !== "ADMIN") errors.role = "Choose pharmacist or admin.";
    const password = typeof body.password === "string" ? body.password : "";
    const problems = passwordProblems(password);
    if (problems.length) errors.password = problems.join(" ");
    if (!errors.email && (await db().user.findUnique({ where: { email } }))) errors.email = "This e-mail address is already registered.";
    v.throwIf(errors);
    const user = await new AccountService().createUser({ fullName, email, phone, password, role, active: true });
    await recordAudit(db(), adminId, "USER", user.id, "CREATE", null, { email, role });
    return user.id;
  }

  // ---- settings (FR-082, NFR-030) --------------------------------------------------------------------------
  async settings() {
    const rows = await new SettingsRepository(db()).all();
    return rows.map((r) => ({ key: r.key, value: r.value, description: r.description, label: SETTINGS[r.key]?.label ?? r.key, kind: SETTINGS[r.key]?.kind }));
  }

  async updateSettings(body: Record<string, unknown>, adminId: number) {
    const errors: v.Errors = {};
    const values: Record<string, string> = {};
    for (const [key, s] of Object.entries(SETTINGS)) {
      const raw = String(body[key] ?? "").trim();
      const n = Number(raw);
      const ok = raw !== "" && Number.isFinite(n) && (s.kind === "money" ? /^\d+(\.\d{1,2})?$/.test(raw) : /^\d+$/.test(raw)) && n >= s.min && n <= s.max;
      if (!ok) {
        errors[key] = s.kind === "int" ? `Enter a whole number from ${s.min} to ${s.max}.` : `Enter an amount from 0 to ${s.max}, for example 30 or 29.50.`;
      } else {
        values[key] = Number.isInteger(n) ? String(n) : n.toFixed(2);
      }
    }
    v.throwIf(errors);
    await transaction(async ({ tx }) => {
      const repo = new SettingsRepository(tx);
      const old = Object.fromEntries((await repo.all()).map((r) => [r.key, r.value]));
      for (const [k, val] of Object.entries(values)) await repo.set(k, val);
      await recordAudit(tx, adminId, "SETTINGS", null, "UPDATE", old, values);
    });
  }
}
