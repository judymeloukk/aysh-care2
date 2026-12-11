/**
 * Production/dev entry point: one Node process, one HTTPS origin (Railway in production).
 *   Express (REST API /api/v1, health, media)  +  Socket.IO (/socket.io)  +  pg-boss jobs  +  Next.js (pages).
 * Next.js is mounted as the catch-all handler (custom server), so cookies stay first-party and WebSockets
 * share the origin.
 */
import { createServer } from "node:http";
import next from "next";
import { config } from "./config";
import { createApp } from "./app";
import { disconnect } from "./db";
import { watchIdle } from "./idle";
import { startJobs, stopJobs } from "./jobs/queue";
import { attachRealtime } from "./realtime/socket";

async function main() {
  const dev = !config.isProd;
  const nextApp = next({ dev, dir: process.cwd() });
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();

  const app = createApp();
  app.all("/{*splat}", (req, res) => {
    // The visitor's address as Express works it out behind the proxy (trust proxy). Server components forward it on
    // their loopback API calls (src/lib/server-api.ts), so each visitor keeps their own rate-limit bucket instead of
    // all page renders sharing the server's own address. Always overwritten here, so a client cannot set it.
    req.headers["x-aysh-visitor"] = req.ip ?? "";
    return handle(req, res);
  });

  const server = createServer(app);
  const io = attachRealtime(server);
  watchIdle(server, io);

  try {
    await startJobs();
  } catch (err) {
    console.error("Job queue did not start; e-mails will be sent directly.", err);
  }

  server.listen(config.port, () => {
    console.log(`> Aysh Care on ${config.baseUrl} (port ${config.port}, ${config.env})`);
  });

  const shutdown = async () => {
    server.close();
    await stopJobs();
    await disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
