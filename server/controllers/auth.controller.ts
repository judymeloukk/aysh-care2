/** /api/v1/auth — registration, verification, log-in, refresh, log-out, password reset (MOD-01, UC-01/02/19). */
import { Router, type Response } from "express";
import { config } from "../config";
import { AccountService } from "../services/account.service";
import { SessionService, type IssuedSession } from "../services/session.service";
import { ACCESS_COOKIE, REFRESH_COOKIE, authLimiter, requireLogin, uid } from "../http/middleware";
import { UnauthenticatedError } from "../domain/errors";
import { db } from "../db";

const accounts = new AccountService();
const sessions = new SessionService();

function setSessionCookies(res: Response, s: IssuedSession) {
  const base = { httpOnly: true, secure: config.isProd, path: "/" };
  res.cookie(ACCESS_COOKIE, s.accessToken, { ...base, sameSite: "lax", maxAge: config.accessTokenMinutes * 60_000 });
  res.cookie(REFRESH_COOKIE, s.refreshToken, { ...base, sameSite: "strict", maxAge: config.refreshTokenDays * 86_400_000 });
}

function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { path: "/" });
  res.clearCookie(REFRESH_COOKIE, { path: "/" });
}

/** FR-009: where each role lands after log-in. */
export const homeFor = (role: string) => (role === "CUSTOMER" ? "/medicine" : role === "ADMIN" ? "/admin" : "/staff");

export const authRouter = Router();

authRouter.post("/register", authLimiter, async (req, res) => {
  const user = await accounts.register(req.body ?? {});
  res.status(201).json(
    user.isActive
      ? { id: user.id, active: true, message: "Your account is ready. You can log in now." }
      : { id: user.id, active: false, message: "Check your e-mail for the verification link." },
  );
});

authRouter.post("/verify", authLimiter, async (req, res) => {
  await accounts.verifyEmail(req.body?.token);
  res.json({ message: "Your account is active. You can log in now." });
});

authRouter.post("/resend-verification", authLimiter, async (req, res) => {
  await accounts.resendVerification(req.body?.email);
  res.status(202).json({ message: "If the account is waiting for verification, a new link is on its way." });
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const user = await accounts.authenticate(req.body?.email, req.body?.password);
  const session = await sessions.issue(user);
  setSessionCookies(res, session);
  res.json({ user: session.user, redirectTo: homeFor(user.role) });
});

authRouter.post("/refresh", async (req, res) => {
  try {
    const session = await sessions.rotate(req.cookies?.[REFRESH_COOKIE]);
    setSessionCookies(res, session);
    res.json({ user: session.user });
  } catch (err) {
    clearSessionCookies(res);
    throw err;
  }
});

authRouter.post("/logout", async (req, res) => {
  await sessions.revoke(req.cookies?.[REFRESH_COOKIE]); // FR-014
  clearSessionCookies(res);
  res.status(204).end();
});

authRouter.post("/forgot-password", authLimiter, async (req, res) => {
  await accounts.requestPasswordReset(req.body?.email);
  res.status(202).json({ message: "If an account uses this address, we sent a reset link. It works for 30 minutes." });
});

authRouter.get("/reset-password/check", async (req, res) => {
  await accounts.checkResetToken(req.query.token);
  res.json({ valid: true });
});

authRouter.post("/reset-password", authLimiter, async (req, res) => {
  await accounts.resetPassword(req.body?.token, req.body?.password, req.body?.confirmPassword);
  res.json({ message: "Password changed. Log in with the new password." });
});

authRouter.get("/me", requireLogin, async (req, res) => {
  const user = await db().user.findUnique({ where: { id: uid(req) }, select: { id: true, fullName: true, email: true, role: true, isActive: true } });
  if (!user || !user.isActive) {
    clearSessionCookies(res);
    return res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Log in to continue." } });
  }
  res.json({ user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } });
});

/**
 * Who is logged in, without an error for guests: { user } or { user: null } (always 200).
 * An expired access cookie is renewed here from the refresh cookie, so pages rendered after 15 minutes stay logged in.
 */
authRouter.get("/session", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const publicUser = (u: { id: number; fullName: string; email: string; role: string }) => ({ id: u.id, fullName: u.fullName, email: u.email, role: u.role });
  if (req.user) {
    const user = await db().user.findUnique({ where: { id: uid(req) }, select: { id: true, fullName: true, email: true, role: true, isActive: true } });
    if (user?.isActive) return res.json({ user: publicUser(user) });
  }
  if (req.cookies?.[REFRESH_COOKIE]) {
    try {
      const session = await sessions.rotate(req.cookies[REFRESH_COOKIE]);
      setSessionCookies(res, session);
      return res.json({ user: session.user });
    } catch (err) {
      clearSessionCookies(res);
      if (!(err instanceof UnauthenticatedError)) throw err;
    }
  }
  res.json({ user: null });
});
