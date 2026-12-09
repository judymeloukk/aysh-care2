"use client";
// Realtime updates over Socket.IO (web capstone advanced feature: WebSockets). The handshake uses the httpOnly
// access cookie; when that 15-minute token has expired the client renews it once and reconnects, so live order
// tracking keeps working for an active user.
import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";

type Handlers = Record<string, (payload: unknown) => void>;

let socket: Socket | null = null;
let users = 0;

function shared(): Socket {
  if (socket) return socket;
  const s = io({ path: "/socket.io", withCredentials: true, transports: ["websocket", "polling"] });
  let renewing = false;
  s.on("connect_error", async (err) => {
    if (err.message !== "unauthenticated" || renewing) return;
    renewing = true;
    const ok = await fetch("/api/v1/auth/refresh", { method: "POST", credentials: "same-origin" })
      .then((r) => r.ok)
      .catch(() => false);
    renewing = false;
    if (ok) s.connect();
  });
  socket = s;
  return s;
}

/** Subscribe to server events while the component is mounted (only for logged-in users). */
export function useLive(enabled: boolean, handlers: Handlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    if (!enabled) return;
    const s = shared();
    users += 1;
    const names = Object.keys(ref.current);
    const bound = names.map((name) => {
      const fn = (payload: unknown) => ref.current[name]?.(payload);
      s.on(name, fn);
      return [name, fn] as const;
    });
    if (!s.connected) s.connect();
    return () => {
      bound.forEach(([name, fn]) => s.off(name, fn));
      users -= 1;
      if (users === 0) {
        s.disconnect();
        socket = null;
      }
    };
  }, [enabled]);
}
