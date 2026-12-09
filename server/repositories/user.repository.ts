/** UserRepository — users, their one-time tokens and addresses (Repository pattern, MOD-01). */
import type { Tx } from "../db";
import type { Prisma } from "../generated/prisma/client";
import type { Role, TokenType } from "../generated/prisma/enums";

export class UserRepository {
  constructor(private readonly db: Tx) {}

  byEmail(email: string) {
    return this.db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  }

  byId(id: number) {
    return this.db.user.findUnique({ where: { id } });
  }

  insert(data: { fullName: string; email: string; phone: string | null; passwordHash: string; role: Role; isActive: boolean }) {
    return this.db.user.create({ data });
  }

  update(id: number, data: Prisma.UserUpdateInput) {
    return this.db.user.update({ where: { id }, data });
  }

  addToken(userId: number, tokenHash: string, tokenType: TokenType, expiresAt: Date) {
    return this.db.authToken.create({ data: { userId, tokenHash, tokenType, expiresAt } });
  }

  /** Invalidate earlier unused tokens of this type, so only the newest link works. */
  expireTokens(userId: number, tokenType: TokenType, now: Date) {
    return this.db.authToken.updateMany({ where: { userId, tokenType, usedAt: null }, data: { usedAt: now } });
  }

  findToken(tokenHash: string, tokenType: TokenType) {
    return this.db.authToken.findFirst({ where: { tokenHash, tokenType } });
  }

  useToken(id: number, now: Date) {
    return this.db.authToken.update({ where: { id }, data: { usedAt: now } });
  }

  /** Own address only: another customer's address id returns null (NFR-013). */
  address(userId: number, addressId: number) {
    return this.db.address.findFirst({ where: { id: addressId, userId } });
  }

  addresses(userId: number) {
    return this.db.address.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] });
  }
}
