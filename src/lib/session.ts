"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import type { SessionUser } from "./types";

/** Current user, or null when logged out. */
export function useSession() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api<{ user: SessionUser }>("/auth/me")).user;
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
}

type CartView = { lines: Array<{ quantity: number }> };

/** Number of units in the cart (customers only). */
export function useCartCount(enabled: boolean) {
  const q = useQuery({
    queryKey: ["cart"],
    queryFn: () => api<CartView>("/cart"),
    enabled,
  });
  return q.data?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    qc.clear();
    window.location.assign("/");
  };
}
