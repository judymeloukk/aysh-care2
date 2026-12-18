/**
 * AccountService — registration, verification, authentication, lock-out, reset, profile, addresses, removal.
 * SRS v2.1 FR-001..FR-014, FR-075..FR-077, NFR-009, NFR-010, NFR-015, NFR-019 (MOD-01). Ported from accounts.py.
 */
import { config } from "../config";
import { db, transaction, type Tx } from "../db";
import { AccountUnavailable, InvalidCredentials, NotFoundError, TokenError, ValidationError } from "../domain/errors";
import { OPEN_STATUSES, passwordProblems } from "../domain/rules";
import { ALLERGY_GROUPS, ALLERGY_KEYS, CONDITION_KEYS, CONDITIONS, isAllergyKey, isConditionKey } from "../domain/drug-knowledge";
import { hashPassword, hashToken, newToken, verifyPassword } from "../lib/security";
import * as v from "../lib/validation";
import { UserRepository } from "../repositories/user.repository";
import type { Role, TokenType } from "../generated/prisma/enums";
import type { User } from "../generated/prisma/client";
import { sendEmail } from "./notification.service";
import { SessionService } from "./session.service";

function checkNewPassword(errors: v.Errors, password: unknown, confirm: unknown, field = "password") {
  const pw = typeof password === "string" ? password : "";
  const problems = passwordProblems(pw);
  if (problems.length) errors[field] = problems.join(" ");
  else if (pw !== confirm) errors.confirmPassword = "Passwords do not match.";
  return pw;
}

const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: config.timezone }).format(d);

export class AccountService {
  private users = new UserRepository(db());

  // ---- creation (FR-001..FR-003) -------------------------------------------------------------------
  async createUser(input: { fullName: string; email: string; phone: string | null; password: string; role?: Role; active?: boolean }) {
    const role = input.role ?? "CUSTOMER";
    return transaction(async ({ tx }) => {
      const user = await new UserRepository(tx).insert({
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
        role,
        isActive: input.active ?? false,
      });
      if (role === "CUSTOMER") await tx.cart.create({ data: { userId: user.id } }); // FR-003
      return user;
    });
  }

  async register(body: Record<string, unknown>) {
    const errors: v.Errors = {};
    const fullName = v.requireText(errors, "fullName", body.fullName, "Enter your full name.", 100);
    const email = v.email(errors, body.email);
    const phone = v.phone(errors, body.phone);
    const password = checkNewPassword(errors, body.password, body.confirmPassword);
    if (!errors.email && (await this.users.byEmail(email))) {
      errors.email = "This e-mail address is already registered. Log in or reset your password.";
    }
    v.throwIf(errors);
    // Without real e-mail (config.autoVerifyEmail) the account is active at once instead of waiting for a link.
    const user = await this.createUser({ fullName, email, phone, password, active: config.autoVerifyEmail });
    if (!user.isActive) await this.sendVerification(user);
    return user;
  }

  // ---- verification (FR-004, FR-075, NFR-015) -------------------------------------------------------
  private async issueToken(tx: Tx, userId: number, type: TokenType, ttlMs: number): Promise<string> {
    const raw = newToken();
    const repo = new UserRepository(tx);
    await repo.expireTokens(userId, type, new Date());
    await repo.addToken(userId, hashToken(raw), type, new Date(Date.now() + ttlMs));
    return raw;
  }

  private async sendVerification(user: User) {
    const raw = await transaction(({ tx }) => this.issueToken(tx, user.id, "EMAIL_VERIFICATION", config.verifyTokenHours * 3_600_000));
    await sendEmail("verify", user.email, "Verify your Aysh Care account", { name: user.fullName, token: raw, hours: config.verifyTokenHours });
  }

  private async validToken(raw: unknown, type: TokenType) {
    const tok = await this.users.findToken(hashToken(typeof raw === "string" ? raw : ""), type);
    if (!tok || tok.usedAt) throw new TokenError("This link is not valid or has already been used.");
    if (tok.expiresAt <= new Date()) throw new TokenError("This link has expired.");
    return tok;
  }

  async verifyEmail(raw: unknown) {
    const tok = await this.validToken(raw, "EMAIL_VERIFICATION");
    await transaction(async ({ tx }) => {
      const repo = new UserRepository(tx);
      await repo.useToken(tok.id, new Date());
      await repo.update(tok.userId, { isActive: true });
    });
  }

  /** Inactive and never verified (as opposed to deactivated by the admin or removed). */
  async isUnverified(user: User): Promise<boolean> {
    if (user.isActive) return false;
    const [issued, used] = await Promise.all([
      db().authToken.count({ where: { userId: user.id, tokenType: "EMAIL_VERIFICATION" } }),
      db().authToken.count({ where: { userId: user.id, tokenType: "EMAIL_VERIFICATION", usedAt: { not: null } } }),
    ]);
    return issued > 0 && used === 0;
  }

  async resendVerification(email: unknown) {
    const user = await this.users.byEmail(typeof email === "string" ? email : "");
    if (user && (await this.isUnverified(user))) await this.sendVerification(user); // same answer either way
  }

  // ---- authentication and lock-out (FR-007, FR-008, FR-011, FR-077) --------------------------------
  async authenticate(email: unknown, password: unknown): Promise<User> {
    const user = await this.users.byEmail(typeof email === "string" ? email : "");
    if (!user) throw new InvalidCredentials();
    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      throw new AccountUnavailable(
        `This account is locked after too many failed log-in attempts. Try again after ${fmtTime(user.lockedUntil)}, or reset your password.`,
      );
    }
    if (!(await verifyPassword(user.passwordHash, typeof password === "string" ? password : ""))) {
      await this.recordFailure(user, now);
      throw new InvalidCredentials();
    }
    if (!user.isActive) {
      if ((await this.isUnverified(user)) && config.autoVerifyEmail) {
        // Registered while the verification e-mail was still required, but the server has no real e-mail now
        // (AUTO_VERIFY_EMAIL): the right password is enough, so the waiting link is used up and the account opens.
        await transaction(async ({ tx }) => {
          await tx.authToken.updateMany({ where: { userId: user.id, tokenType: "EMAIL_VERIFICATION", usedAt: null }, data: { usedAt: now } });
          await new UserRepository(tx).update(user.id, { isActive: true });
        });
        return this.users.update(user.id, { failedLoginCount: 0, lockedUntil: null });
      }
      if (await this.isUnverified(user)) {
        throw new AccountUnavailable("This account is not active yet. Open the verification link we e-mailed you, or request a new one.");
      }
      throw new AccountUnavailable("This account is not active. It has been deactivated; contact the pharmacy.");
    }
    return this.users.update(user.id, { failedLoginCount: 0, lockedUntil: null });
  }

  /** Atomic counter: parallel wrong guesses each add one. */
  private async recordFailure(user: User, now: Date) {
    const updated = await db().user.update({ where: { id: user.id }, data: { failedLoginCount: { increment: 1 } } });
    if (updated.failedLoginCount < config.lockoutAttempts) return;
    await this.users.update(user.id, { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + config.lockoutMinutes * 60_000) });
    await sendEmail("locked", user.email, "Your Aysh Care account was locked", {
      name: user.fullName,
      minutes: config.lockoutMinutes,
      attempts: config.lockoutAttempts,
    });
  }

  // ---- password reset (FR-012, FR-076) ---------------------------------------------------------------
  async requestPasswordReset(email: unknown) {
    const user = await this.users.byEmail(typeof email === "string" ? email : "");
    if (!user || user.email.endsWith("@removed.invalid")) return; // no account enumeration
    const raw = await transaction(({ tx }) => this.issueToken(tx, user.id, "PASSWORD_RESET", config.resetTokenMinutes * 60_000));
    await sendEmail("reset", user.email, "Reset your Aysh Care password", { name: user.fullName, token: raw, minutes: config.resetTokenMinutes });
  }

  async checkResetToken(raw: unknown) {
    await this.validToken(raw, "PASSWORD_RESET");
  }

  async resetPassword(raw: unknown, password: unknown, confirm: unknown) {
    const tok = await this.validToken(raw, "PASSWORD_RESET");
    const errors: v.Errors = {};
    const pw = checkNewPassword(errors, password, confirm);
    v.throwIf(errors);
    await transaction(async ({ tx }) => {
      const repo = new UserRepository(tx);
      await repo.useToken(tok.id, new Date());
      await repo.update(tok.userId, { passwordHash: await hashPassword(pw), failedLoginCount: 0, lockedUntil: null });
    });
    await new SessionService().revokeAllForUser(tok.userId);
  }

  // ---- profile (FR-005) --------------------------------------------------------------------------------
  async profile(userId: number) {
    const u = await this.users.byId(userId);
    if (!u) throw new NotFoundError("User");
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt,
      allergies: u.allergies.filter(isAllergyKey),
      allergyOptions: ALLERGY_KEYS.map((key) => ({ key, label: ALLERGY_GROUPS[key].label })),
      conditions: u.conditions.filter(isConditionKey),
      conditionOptions: CONDITION_KEYS.map((key) => ({ key, label: CONDITIONS[key] })),
    };
  }

  async updateProfile(userId: number, body: Record<string, unknown>) {
    const errors: v.Errors = {};
    const fullName = v.requireText(errors, "fullName", body.fullName, "Enter your full name.", 100);
    const phone = v.phone(errors, body.phone);
    v.throwIf(errors);
    await this.users.update(userId, { fullName, phone });
    return this.profile(userId);
  }

  /** Allergies the pharmacist co-pilot checks orders against. Only keys from ALLERGY_GROUPS are kept. */
  async updateAllergies(userId: number, body: Record<string, unknown>) {
    const raw = Array.isArray(body.allergies) ? body.allergies : [];
    const allergies = [...new Set(raw.filter(isAllergyKey))];
    await this.users.update(userId, { allergies });
    return this.profile(userId);
  }

  /** Long-term conditions the pharmacist co-pilot checks orders against. Only keys from CONDITIONS are kept. */
  async updateConditions(userId: number, body: Record<string, unknown>) {
    const raw = Array.isArray(body.conditions) ? body.conditions : [];
    const conditions = [...new Set(raw.filter(isConditionKey))];
    await this.users.update(userId, { conditions });
    return this.profile(userId);
  }

  async changePassword(userId: number, body: Record<string, unknown>) {
    const errors: v.Errors = {};
    const user = await this.users.byId(userId);
    if (!user) throw new NotFoundError("User");
    if (!(await verifyPassword(user.passwordHash, typeof body.currentPassword === "string" ? body.currentPassword : ""))) {
      errors.currentPassword = "The current password is incorrect.";
    }
    const pw = checkNewPassword(errors, body.password, body.confirmPassword);
    v.throwIf(errors);
    await this.users.update(userId, { passwordHash: await hashPassword(pw) });
  }

  // ---- addresses (FR-006) --------------------------------------------------------------------------------
  private addressFields(body: Record<string, unknown>) {
    const errors: v.Errors = {};
    const street = v.requireText(errors, "street", body.street, "Enter the street and building.", 150);
    const city = v.requireText(errors, "city", body.city, "Enter the city.", 60);
    const phone = v.phone(errors, body.phone, "phone", false);
    v.throwIf(errors);
    return { street, city, phone };
  }

  addresses(userId: number) {
    return this.users.addresses(userId);
  }

  async addAddress(userId: number, body: Record<string, unknown>) {
    const fields = this.addressFields(body);
    return transaction(async ({ tx }) => {
      const hasDefault = await tx.address.count({ where: { userId, isDefault: true } });
      return tx.address.create({ data: { userId, ...fields, isDefault: hasDefault === 0 } });
    });
  }

  async updateAddress(userId: number, addressId: number, body: Record<string, unknown>) {
    const fields = this.addressFields(body);
    const res = await db().address.updateMany({ where: { id: addressId, userId }, data: fields });
    if (res.count === 0) throw new NotFoundError("Address"); // someone else's address looks like a missing one (NFR-013)
  }

  async setDefaultAddress(userId: number, addressId: number) {
    await transaction(async ({ tx }) => {
      if (!(await new UserRepository(tx).address(userId, addressId))) throw new NotFoundError("Address");
      await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      await tx.address.update({ where: { id: addressId }, data: { isDefault: true } });
    });
  }

  async deleteAddress(userId: number, addressId: number) {
    await transaction(async ({ tx }) => {
      const row = await new UserRepository(tx).address(userId, addressId);
      if (!row) throw new NotFoundError("Address");
      await tx.address.delete({ where: { id: addressId } });
      if (row.isDefault) {
        const first = await tx.address.findFirst({ where: { userId }, orderBy: { id: "asc" } });
        if (first) await tx.address.update({ where: { id: first.id }, data: { isDefault: true } });
      }
    });
  }

  // ---- removal request (NFR-019) --------------------------------------------------------------------------
  async removeAccount(userId: number, password: unknown) {
    const user = await this.users.byId(userId);
    if (!user || !(await verifyPassword(user.passwordHash, typeof password === "string" ? password : ""))) {
      throw new ValidationError({ password: "The password is incorrect." });
    }
    const open = await db().order.count({ where: { userId, status: { in: OPEN_STATUSES } } });
    if (open) throw new ValidationError({ password: "You have open orders. Wait until they are delivered or cancel them, then ask again." });
    await transaction(async ({ tx }) => {
      await new UserRepository(tx).update(userId, {
        fullName: "Removed customer",
        email: `removed-${userId}@removed.invalid`,
        phone: null,
        allergies: [],
        conditions: [],
        passwordHash: await hashPassword(newToken()),
        isActive: false,
        failedLoginCount: 0,
        lockedUntil: null,
      });
      await tx.address.deleteMany({ where: { userId } });
      await tx.cartItem.deleteMany({ where: { cart: { userId } } });
      await tx.authToken.deleteMany({ where: { userId } });
    });
    await new SessionService().revokeAllForUser(userId);
  }
}
