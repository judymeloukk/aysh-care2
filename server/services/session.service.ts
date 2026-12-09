/**
 * SessionService — stateless JWT access tokens with rotating refresh tokens (web capstone 2.2), both sent as
 * httpOnly cookies. Refresh tokens are random, stored only as SHA-256 hashes (NFR-015) and rotated on every use;
 * presenting an already-rotated token revokes the whole family (token theft detection).
 * FR-013: a family unused for 30 minutes is dead (idle timeout). FR-014: logout revokes the family at once.
 */
import { randomBytes } from "node:crypto";
import { config } from "../config";
import { db } from "../db";
import { UnauthenticatedError } from "../domain/errors";
import { hashToken, newToken, signAccessToken } from "../lib/security";
import type { User } from "../generated/prisma/client";

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
  user: { id: number; fullName: string; email: string; role: User["role"] };
}

const minutes = (n: number) => n * 60_000;

export class SessionService {
  private async create(user: User, familyId: string): Promise<IssuedSession> {
    const raw = newToken();
    await db().refreshToken.create({
      data: { userId: user.id, tokenHash: hashToken(raw), familyId, expiresAt: new Date(Date.now() + config.refreshTokenDays * 86_400_000) },
    });
    return {
      accessToken: await signAccessToken({ sub: user.id, role: user.role, name: user.fullName }),
      refreshToken: raw,
      user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
    };
  }

  issue(user: User): Promise<IssuedSession> {
    return this.create(user, randomBytes(16).toString("hex"));
  }

  async rotate(raw: string | undefined): Promise<IssuedSession> {
    if (!raw) throw new UnauthenticatedError();
    const token = await db().refreshToken.findUnique({ where: { tokenHash: hashToken(raw) }, include: { user: true } });
    if (!token) throw new UnauthenticatedError();
    const now = Date.now();
    if (token.revokedAt) {
      await this.revokeFamily(token.familyId); // reuse of a rotated token: assume theft
      throw new UnauthenticatedError("Your session ended. Log in again.");
    }
    const idle = now - token.lastUsedAt.getTime() > minutes(config.idleTimeoutMinutes);
    if (idle || token.expiresAt.getTime() <= now || !token.user.isActive) {
      await this.revokeFamily(token.familyId);
      throw new UnauthenticatedError(idle ? "You were logged out after 30 minutes of inactivity." : "Your session ended. Log in again.");
    }
    const next = await this.create(token.user, token.familyId);
    const created = await db().refreshToken.findUnique({ where: { tokenHash: hashToken(next.refreshToken) } });
    // Conditional update: two parallel refreshes with the same token cannot both succeed.
    const res = await db().refreshToken.updateMany({
      where: { id: token.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedBy: created!.id },
    });
    if (res.count !== 1) {
      await this.revokeFamily(token.familyId);
      throw new UnauthenticatedError("Your session ended. Log in again.");
    }
    return next;
  }

  async revoke(raw: string | undefined): Promise<void> {
    if (!raw) return;
    const token = await db().refreshToken.findUnique({ where: { tokenHash: hashToken(raw) } });
    if (token) await this.revokeFamily(token.familyId);
  }

  revokeFamily(familyId: string) {
    return db().refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Deactivation, password change/reset and account removal end every session of the user. */
  revokeAllForUser(userId: number) {
    return db().refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }
}
