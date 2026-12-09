/**
 * Password hashing (NFR-009: salted bcrypt), one-time tokens stored only as hashes (NFR-015) and JWT access tokens.
 */
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { config } from "../config";
import type { Role } from "../generated/prisma/enums";

const BCRYPT_ROUNDS = config.isTest ? 4 : 12;

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, BCRYPT_ROUNDS);
export const verifyPassword = (hash: string, password: string): Promise<boolean> => bcrypt.compare(password, hash);

/** URL-safe random token; only its SHA-256 hash is stored. */
export const newToken = (): string => randomBytes(32).toString("base64url");
export const hashToken = (raw: string): string => createHash("sha256").update(raw).digest("hex");

export interface AccessClaims {
  sub: number;
  role: Role;
  name: string;
}

const key = new TextEncoder().encode(config.jwtSecret);

export async function signAccessToken(claims: AccessClaims): Promise<string> {
  return new SignJWT({ role: claims.role, name: claims.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(claims.sub))
    .setIssuedAt()
    .setIssuer("aysh-care")
    .setExpirationTime(`${config.accessTokenMinutes}m`)
    .sign(key);
}

export async function verifyAccessToken(token: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key, { issuer: "aysh-care", algorithms: ["HS256"] });
    return { sub: Number(payload.sub), role: payload.role as Role, name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}
