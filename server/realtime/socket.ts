/**
 * Realtime layer (web capstone advanced feature 1: WebSockets via Socket.IO).
 *
 * The handshake is authenticated with the same httpOnly access cookie as the REST API. Rooms:
 *   user:<id>  — a customer's own order updates (live status timeline, FR-062)
 *   staff      — pharmacists and admins: new orders, prescriptions to review, low-stock alerts (FR-052, FR-072)
 * Events come from the domain event bus after the database transaction has committed.
 */
import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { config } from "../config";
import { events } from "../events";
import { verifyAccessToken } from "../lib/security";
import { ACCESS_COOKIE } from "../http/middleware";

function readCookie(header: string | undefined, name: string): string | undefined {
  return header
    ?.split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export function attachRealtime(server: HttpServer): Server {
  const io = new Server(server, {
    path: "/socket.io",
    cors: { origin: config.corsOrigins, credentials: true },
    serveClient: false,
  });

  io.use(async (socket, next) => {
    const token = readCookie(socket.handshake.headers.cookie, ACCESS_COOKIE);
    const claims = token ? await verifyAccessToken(decodeURIComponent(token)) : null;
    if (!claims) return next(new Error("unauthenticated"));
    socket.data.user = claims;
    next();
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as { sub: number; role: string };
    socket.join(`user:${user.sub}`);
    if (user.role === "PHARMACIST" || user.role === "ADMIN") socket.join("staff");
  });

  events.on("order.created", (e) => {
    io.to("staff").emit("order:created", e);
    io.to(`user:${e.userId}`).emit("order:status", { ...e, note: "Order placed" });
  });
  events.on("order.status", (e) => {
    io.to(`user:${e.userId}`).emit("order:status", e);
    io.to("staff").emit("order:updated", e);
  });
  events.on("prescription.pending", (e) => io.to("staff").emit("prescription:pending", e));
  events.on("stock.low", (e) => io.to("staff").emit("stock:low", e));

  return io;
}
