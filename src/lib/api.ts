"use client";
// Browser client for /api/v1. Cookies carry the session (httpOnly), so no token handling here.
// On a 401 it asks for a new access token once (refresh rotation) and retries, so an active user is not logged out
// every 15 minutes; the server still ends sessions idle for 30 minutes (FR-013).
import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: Record<string, string> = {},
  ) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;
function refreshOnce(): Promise<boolean> {
  refreshing ??= fetch("/api/v1/auth/refresh", { method: "POST", credentials: "same-origin" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}, retry = true): Promise<T> {
  const { json, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set("Content-Type", "application/json");
  const res = await fetch(`/api/v1${path}`, {
    credentials: "same-origin",
    ...rest,
    headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 401 && retry && (!path.startsWith("/auth/") || path === "/auth/me")) {
    if (await refreshOnce()) return api<T>(path, init, false);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as ApiErrorBody).error ?? { code: "HTTP_" + res.status, message: "Something went wrong. Please try again." };
    throw new ApiError(res.status, e.code, e.message, e.details);
  }
  return data as T;
}
