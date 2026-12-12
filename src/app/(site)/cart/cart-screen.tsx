"use client";
// Cart (UC-05, UC-13; FR-026..FR-033): change quantities, remove lines, see the bill and any line that cannot be
// ordered. The cart is stored on the server, so it survives log-out and other devices (FR-030).
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { egp } from "@/lib/format";
import type { CartView } from "@/lib/types";
import { Bill } from "@/components/shop/bill";
import { ProductImage } from "@/components/shop/product-card";
import { Alert, Empty, Loading } from "@/components/ui/kit";
import { PillLink } from "@/components/ui/brand";

export function CartScreen() {
  const { data: user, isLoading: loadingUser } = useSession();
  const qc = useQueryClient();
  const cart = useQuery({ queryKey: ["cart"], queryFn: () => api<CartView>("/cart"), enabled: user?.role === "CUSTOMER" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  if (loadingUser) return <Loading />;
  if (!user)
    return (
      <Empty title="Log in to see your cart.">
        <p>Your cart is saved to your account, so it is there on every device.</p>
        <PillLink href="/login?next=/cart">Log in</PillLink>
      </Empty>
    );
  if (user.role !== "CUSTOMER") return <Empty title="Staff accounts do not have a cart." />;
  if (cart.isLoading || !cart.data) return <Loading />;

  const change = async (productId: number, req: () => Promise<CartView>) => {
    setBusy(productId);
    setError(null);
    try {
      qc.setQueryData(["cart"], await req());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update the cart.");
    } finally {
      setBusy(null);
    }
  };
  const setQty = (id: number, quantity: number) => change(id, () => api<CartView>(`/cart/items/${id}`, { method: "PATCH", json: { quantity } }));
  const remove = (id: number) => change(id, () => api<CartView>(`/cart/items/${id}`, { method: "DELETE" }));

  const c = cart.data;
  if (!c.lines.length)
    return (
      <Empty title="Your cart is empty.">
        <p>Find what you need in the shop.</p>
        <PillLink href="/medicine">Browse medicines</PillLink>
      </Empty>
    );

  return (
    <div className="cart">
      <section aria-label="Items" className="cart__lines">
        <Alert>{error}</Alert>
        {c.hasProblems && <Alert tone="info">Some items cannot be ordered right now. Fix the lines marked below to continue.</Alert>}
        <ul className="lines">
          {c.lines.map((l) => (
            <li key={l.productId} className={`line${l.problem ? " line--problem" : ""}`} aria-busy={busy === l.productId}>
              <ProductImage src={l.imageUrl} alt="" className="line__img" sizes="72px" />
              <div className="line__main">
                <Link href={`/product/${l.productId}`} className="line__name">
                  {l.name}
                </Link>
                <p className="line__meta">
                  {[l.dosageForm, egp(l.price) + " each", l.requiresPrescription && "Prescription needed"].filter(Boolean).join(" · ")}
                </p>
                {l.problem && <p className="field__error">{l.problem}</p>}
              </div>
              <div className="qty" role="group" aria-label={`Quantity of ${l.name}`}>
                <button type="button" aria-label="One less" disabled={l.quantity <= 1 || busy !== null} onClick={() => setQty(l.productId, l.quantity - 1)}>
                  −
                </button>
                <output>{l.quantity}</output>
                <button type="button" aria-label="One more" disabled={busy !== null} onClick={() => setQty(l.productId, l.quantity + 1)}>
                  +
                </button>
              </div>
              <p className="line__total">{egp(l.lineTotal)}</p>
              <button type="button" className="link-quiet" onClick={() => remove(l.productId)} disabled={busy !== null}>
                Remove<span className="visually-hidden"> {l.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <aside className="summary" aria-label="Order summary">
        <h2 className="t-card">Summary</h2>
        <Bill bill={c.bill} />
        {c.containsRx && <p className="t-caption">Your cart has prescription-only medicine. You will upload the prescription at checkout.</p>}
        {c.hasProblems ? (
          <button type="button" className="btn-solid btn-solid--dark w-100" disabled>
            Fix the marked items to check out
          </button>
        ) : (
          <Link href="/checkout" className="btn-solid btn-solid--dark w-100">
            Go to checkout
          </Link>
        )}
        <Link href="/medicine" className="link-quiet">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
