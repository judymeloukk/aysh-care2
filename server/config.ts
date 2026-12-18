/** All configuration comes from environment variables (no secrets in Git — web capstone 2.4). */
import "dotenv/config";

function required(name: string, fallbackForDev?: string): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV !== "production" && fallbackForDev !== undefined) return fallbackForDev;
  throw new Error(`Missing environment variable ${name}`);
}

/**
 * Neon connection strings end with `sslmode=require&channel_binding=require`. node-postgres ignores
 * `channel_binding` in a URL and warns that it treats `sslmode=require` as `verify-full`, so the parameter is dropped
 * and `verify-full` is spelled out: the same encrypted, certificate-checked connection, stated explicitly.
 */
function pgUrl(raw: string): string {
  try {
    const url = new URL(raw);
    url.searchParams.delete("channel_binding");
    if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
    return url.toString();
  } catch {
    return raw;
  }
}

const isTest = process.env.NODE_ENV === "test";
const notifier = (process.env.NOTIFIER ?? "outbox") as "outbox" | "smtp";
// Railway sets RAILWAY_PUBLIC_DOMAIN (<service>.up.railway.app) once the service has a public domain, so the public
// URL and the allowed browser origin work without extra settings; BASE_URL and CORS_ORIGINS still win when set.
const publicUrl =
  process.env.BASE_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "") ||
  "http://localhost:3000";

export const config = {
  env: process.env.NODE_ENV ?? "development",
  isProd: process.env.NODE_ENV === "production",
  isTest,
  port: Number(process.env.PORT ?? 3000),
  baseUrl: publicUrl,
  // Runtime queries use the pooled URL; the job queue (and migrations, see prisma.config.ts) use the direct one.
  databaseUrl: pgUrl(isTest ? required("TEST_DATABASE_URL") : required("DATABASE_URL")),
  directUrl: pgUrl(process.env.DIRECT_URL || (isTest ? required("TEST_DATABASE_URL") : required("DATABASE_URL"))),
  jwtSecret: required("JWT_SECRET", "dev-only-secret-change-me-dev-only-secret-change-me"),
  fileKey: required("FILE_ENCRYPTION_KEY", "ZGV2LW9ubHkta2V5LWRldi1vbmx5LWtleS0xMjM0NTY="),
  corsOrigins: (process.env.CORS_ORIGINS || publicUrl).split(",").map((s) => s.trim()).filter(Boolean),
  storageDriver: (process.env.STORAGE_DRIVER ?? "local") as "local" | "cloudinary",
  cloudinaryUrl: process.env.CLOUDINARY_URL ?? "",
  notifier,
  // New customer accounts are active at once, with no verification e-mail. AUTO_VERIFY_EMAIL=on|off; when it is not
  // set, it is on only in production with the outbox notifier: there the e-mail would go to a folder on the server
  // that nobody can open, so the account could never be verified (the live demo, until real e-mail is set up).
  autoVerifyEmail: process.env.AUTO_VERIFY_EMAIL
    ? process.env.AUTO_VERIFY_EMAIL === "on"
    : process.env.NODE_ENV === "production" && notifier === "outbox",
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? "",
    password: process.env.SMTP_PASSWORD ?? "",
    from: process.env.MAIL_FROM ?? "Aysh Care <no-reply@ayshcare.local>",
  },
  adminEmail: process.env.ADMIN_EMAIL ?? "admin@ayshcare.local",
  // AI prescription check (server/adapters/prescription-reviewer.ts). On when an Anthropic API key is set and
  // AI_RX_REVIEW is not "off". The AI approves or rejects on its own only at or above minConfidence; below it, or
  // when it answers UNSURE or fails, the prescription waits for a pharmacist.
  aiReview: {
    enabled: Boolean(process.env.ANTHROPIC_API_KEY) && process.env.AI_RX_REVIEW !== "off",
    model: process.env.AI_RX_MODEL || "claude-opus-5-5",
    minConfidence: Number(process.env.AI_RX_MIN_CONFIDENCE ?? 0.85),
  },
  timezone: "Africa/Cairo",
  // Minutes without visitors before the job queue stops and the database pool closes so the host can sleep the
  // service (server/idle.ts). 0 = always on.
  idleSleepMinutes: Number(process.env.IDLE_SLEEP_MINUTES ?? 0) || 0,
  // Security values from the SRS.
  accessTokenMinutes: 15,
  idleTimeoutMinutes: 30, // FR-013: refresh token slides; unused for 30 minutes = logged out
  refreshTokenDays: 7, // absolute limit of a refresh-token family
  lockoutAttempts: 5, // FR-011
  lockoutMinutes: 15, // FR-011
  verifyTokenHours: 24, // FR-004
  resetTokenMinutes: 30, // FR-012
  prescriptionMaxBytes: 5 * 1024 * 1024, // FR-048
  productImageMaxBytes: 2 * 1024 * 1024,
};

export type Config = typeof config;
