/**
 * Express application: security headers, strict CORS, JSON parsing, the versioned REST API under /api/v1,
 * the health check and centralised error handling. index.ts mounts Next.js behind it for every other path.
 */
import express, { type Express } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config";
import { db } from "./db";
import { fileStorage, LocalFileStorage } from "./adapters/file-storage";
import { adminRouter } from "./controllers/admin.controller";
import { authRouter } from "./controllers/auth.controller";
import { catalogRouter } from "./controllers/catalog.controller";
import { customerRouter } from "./controllers/customer.controller";
import { staffRouter } from "./controllers/staff.controller";
import { errorHandler, notFound } from "./http/errors";
import { apiLimiter, authenticate, originCheck } from "./http/middleware";
import { jobsRunning } from "./jobs/queue";

const startedAt = Date.now();

export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Railway's proxy terminates TLS in front of the app

  // HTTP -> HTTPS (NFR-008); the host's proxy sets x-forwarded-proto.
  if (config.isProd) {
    app.use((req, res, next) => {
      if (req.get("x-forwarded-proto") === "http") return res.redirect(301, `https://${req.get("host")}${req.originalUrl}`);
      next();
    });
  }

  // Next.js sets its own CSP-compatible headers for pages; the API gets helmet's defaults.
  const api = express.Router();
  api.use(helmet({ crossOriginResourcePolicy: { policy: "same-origin" } }));
  api.use(cors({ origin: config.corsOrigins, credentials: true }));
  api.use(express.json({ limit: "100kb" }));
  api.use(express.urlencoded({ extended: false, limit: "100kb" }));
  api.use(cookieParser());
  api.use(apiLimiter);
  api.use(originCheck);
  api.use(authenticate);
  api.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  api.use("/auth", authRouter);
  api.use("/", catalogRouter);
  api.use("/", customerRouter);
  api.use("/staff", staffRouter);
  api.use("/admin", adminRouter);
  api.use(notFound);

  /** Health check for Railway and uptime monitors: process, database and job queue. */
  app.get(["/api/health", "/api/v1/health"], async (_req, res) => {
    let database = "ok";
    try {
      await db().$queryRaw`SELECT 1`;
    } catch {
      database = "down";
    }
    const status = database === "ok" ? "ok" : "degraded";
    res.status(status === "ok" ? 200 : 503).json({
      status,
      database,
      jobs: jobsRunning() ? "running" : "stopped",
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      version: (process.env.RAILWAY_GIT_COMMIT_SHA || process.env.RENDER_GIT_COMMIT)?.slice(0, 7) ?? "dev",
    });
  });

  app.use("/api/v1", api);
  app.use("/api/v1", errorHandler);

  // Product pictures stored on local disk (development). In production they are Cloudinary URLs.
  app.get("/media/products/:name", (req, res) => {
    const storage = fileStorage();
    const file = storage instanceof LocalFileStorage ? storage.productPath(req.params.name) : null;
    if (!file) return res.status(404).end();
    res.sendFile(file, { maxAge: "30d", immutable: true }, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  });

  return app;
}
