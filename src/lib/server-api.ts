import "server-only";
// Server components read the same REST API the browser uses (loopback to this process), forwarding the visitor's
// cookies, so the frontend stays a pure API client (ARCH-01: views → /api/v1 → services → repositories).
// The visitor's address (set by server/index.ts) goes along as X-Forwarded-For, so the API's per-address rate limit
// counts these calls for that visitor, not for the server's own address.
import { cookies, headers } from "next/headers";

const origin = () => `http://127.0.0.1:${process.env.PORT ?? 3000}`;

export async function serverGet<T>(path: string): Promise<T> {
  const jar = await cookies();
  const visitor = (await headers()).get("x-aysh-visitor");
  const res = await fetch(`${origin()}/api/v1${path}`, {
    headers: { cookie: jar.toString(), accept: "application/json", ...(visitor ? { "x-forwarded-for": visitor } : {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`);
  return res.json() as Promise<T>;
}

/** Like serverGet, but returns null for 401/403/404 instead of throwing. */
export async function serverTry<T>(path: string): Promise<T | null> {
  try {
    return await serverGet<T>(path);
  } catch {
    return null;
  }
}
