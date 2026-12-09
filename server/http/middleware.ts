/**
 * HTTP middleware: authentication from the httpOnly access cookie, role-based access control enforced on the
 * server (FR-010, NFR-012), CSRF defence by Origin check, rate limiting, pagination and upload parsing.
 */
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { config } from "../config";
import { ForbiddenError, UnauthenticatedError } from "../domain/errors";
import { verifyAccessToken, type AccessClaims } from "../lib/security";
import type { Role } from "../generated/prisma/enums";

export const ACCESS_COOKIE = "ac_at";
export const REFRESH_COOKIE = "ac_rt";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AccessClaims;
    }
  }
}

/** Reads the access token if there is one; never rejects (public routes can still personalise). */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (token) {
    const claims = await verifyAccessToken(token);
    if (claims) req.user = claims;
  }
  next();
}

/** RBAC guard: 401 when not logged in, 403 when the role is not allowed. */
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new UnauthenticatedError());
    if (roles.length && !roles.includes(req.user.role)) return next(new ForbiddenError());
    next();
  };

export const requireLogin = requireRole();
export const requireCustomer = requireRole("CUSTOMER");
export const requireStaff = requireRole("PHARMACIST", "ADMIN");
export const requireAdmin = requireRole("ADMIN");

/** The logged-in user id (only call after a guard). */
export const uid = (req: Request): number => req.user!.sub;

/**
 * CSRF defence for cookie-authenticated, state-changing requests: the Origin (or Referer) must be one of the
 * allowed origins. Combined with SameSite cookies this blocks cross-site form posts and fetches.
 */
export function originCheck(req: Request, _res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin") ?? (req.get("referer") ? new URL(req.get("referer")!).origin : undefined);
  if (!origin) return config.isTest ? next() : next(new ForbiddenError("Missing request origin."));
  const allowed = new Set([...config.corsOrigins, new URL(config.baseUrl).origin]);
  if (!allowed.has(origin)) return next(new ForbiddenError("Cross-site request blocked."));
  next();
}

const limiterOptions = { standardHeaders: "draft-8" as const, legacyHeaders: false, skip: () => config.isTest };
/** General API limit per IP. */
export const apiLimiter = rateLimit({ windowMs: 60_000, limit: 300, ...limiterOptions });
/** Stricter limit for log-in, registration and reset (brute force / e-mail flooding). */
export const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, ...limiterOptions, message: { error: { code: "RATE_LIMITED", message: "Too many attempts. Wait a few minutes and try again." } } });

/** ?page=&pageSize= with sane bounds (server-side pagination). */
export function paging(req: Request, defaultSize = 12, maxSize = 50) {
  const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, Math.trunc(Number(req.query.pageSize)) || defaultSize));
  return { page, pageSize };
}

export const pageResult = <T>(items: T[], total: number, page: number, pageSize: number) => ({
  items,
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});

/** Single in-memory file, size-limited before it is fully read. */
export const upload = (field: string, maxBytes: number) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes, files: 1, fields: 30 } }).single(field);

export const q = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
