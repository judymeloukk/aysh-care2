"use client";
// Add to cart (UC-05, FR-026). Guests are sent to log in first and come back to the product (FR-027).
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { toast } from "@/components/ui/toast";
import type { CartView } from "@/lib/types";

export function AddToCart({ productId, name, disabled, max = 10, withQty = false, returnTo }: { productId: number; name: string; disabled?: boolean; max?: number; withQty?: boolean; returnTo: string }) {
  const { data: user } = useSession();
  const qc = useQueryClient();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && user.role !== "CUSTOMER") return <p className="t-caption t-muted">Staff accounts cannot place orders.</p>;

  const add = async () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(returnTo)}&reason=cart`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const cart = await api<CartView>("/cart/items", { method: "POST", json: { productId, quantity: qty } });
      qc.setQueryData(["cart"], cart);
      toast(`${name} added to your cart.`, "ok");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not add to cart. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="add-cart">
      {withQty && (
        <div className="qty" aria-label="Quantity">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="One less" disabled={qty <= 1}>
            −
          </button>
          <output aria-live="polite">{qty}</output>
          <button type="button" onClick={() => setQty((q) => Math.min(max, q + 1))} aria-label="One more" disabled={qty >= max}>
            +
          </button>
        </div>
      )}
      <button type="button" className="btn-solid btn-solid--dark" onClick={add} disabled={disabled || busy} aria-busy={busy}>
        {disabled ? "Out of stock" : busy ? "Adding…" : "Add to cart"}
      </button>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
