/**
 * Idle mode for hosts that put an unused service to sleep (Railway's App Sleeping stops a service after about ten
 * minutes without outbound traffic). The job queue polls PostgreSQL every few seconds, which would keep the service
 * and the Neon database awake around the clock. After IDLE_SLEEP_MINUTES with no HTTP requests and no open
 * Socket.IO connections, the queue stops and the database pool closes, so the process goes quiet and can sleep;
 * the next request starts the queue again (the database pool reopens on first use). Scheduled jobs therefore run
 * only while the site is awake; the expiry sweep catches up at every start (see startJobs).
 *
 * Off when IDLE_SLEEP_MINUTES is unset or 0 (local development, tests, always-on hosting).
 */
import type { Server as HttpServer } from "node:http";
import type { Server as SocketServer } from "socket.io";
import { config } from "./config";
import { disconnect } from "./db";
import { startJobs, stopJobs } from "./jobs/queue";

type State = "awake" | "idle";

export function watchIdle(server: HttpServer, io: SocketServer): void {
  const limitMs = config.idleSleepMinutes * 60_000;
  if (!limitMs) return;

  let state: State = "awake";
  let lastActivity = Date.now();
  let change: Promise<void> = Promise.resolve(); // serialises going idle and waking up

  const wake = () => {
    lastActivity = Date.now();
    if (state === "awake") return;
    state = "awake";
    change = change.then(async () => {
      try {
        await startJobs();
        console.log("idle: activity again, job queue restarted");
      } catch (err) {
        console.error("idle: job queue did not restart; e-mails will be sent directly.", err);
      }
    });
  };

  server.on("request", wake);
  server.on("upgrade", wake);

  const timer = setInterval(() => {
    const quiet = Date.now() - lastActivity >= limitMs && io.engine.clientsCount === 0;
    if (state !== "awake" || !quiet) return;
    state = "idle";
    change = change.then(async () => {
      await stopJobs();
      await disconnect();
      console.log(`idle: no visitors for ${config.idleSleepMinutes} min, job queue stopped and database pool closed`);
    });
  }, 30_000);
  timer.unref();
}
