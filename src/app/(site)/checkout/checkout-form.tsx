"use client";
// Checkout (UC-06; FR-036..FR-048, SD-06, SD-07): choose an address, pay by card (simulated gateway in test mode) or
// cash on delivery, and upload the prescription when the cart holds prescription-only medicine. The server re-checks
// every line and the total before anything is charged (FR-038).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Address, CartView } from "@/lib/types";
import { Bill } from "@/components/shop/bill";
import { Alert, Empty, Field, Loading, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";
import { PillLink } from "@/components/ui/brand";
import { Lock } from "@/components/ui/icons";

export function CheckoutForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const cart = useQuery({ queryKey: ["cart"], queryFn: () => api<CartView>("/cart") });
  const addresses = useQuery({ queryKey: ["addresses"], queryFn: () => api<{ items: Address[] }>("/account/addresses") });
  const [method, setMethod] = useState<"CARD" | "CASH_ON_DELIVERY">("CASH_ON_DELIVERY");
  const [lineProblems, setLineProblems] = useState<Record<string, string>>({});

  const newAddress = useSubmit(
    (form) => api<Address>("/account/addresses", { method: "POST", json: formObject(form) }),
    () => qc.invalidateQueries({ queryKey: ["addresses"] }),
  );

  const order = useSubmit(
    async (form) => {
      setLineProblems({});
      try {
        return await api<{ id: number; orderNumber: string }>("/orders", { method: "POST", body: form });
      } catch (e) {
        if (e instanceof ApiError && e.code === "ITEMS_UNAVAILABLE") {
          setLineProblems(e.details);
          qc.invalidateQueries({ queryKey: ["cart"] });
        }
        throw e;
      }
    },
    (res) => {
      qc.invalidateQueries({ queryKey: ["cart"] });
      router.push(`/checkout/done/${res.id}`);
    },
  );

  if (cart.isLoading || addresses.isLoading || !cart.data || !addresses.data) return <Loading />;
  const c = cart.data;
  if (!c.lines.length)
    return (
      <Empty title="Your cart is empty.">
        <PillLink href="/medicine">Browse medicines</PillLink>
      </Empty>
    );
  const list = addresses.data.items;
  const def = list.find((a) => a.isDefault) ?? list[0];
  const fe = order.fields;

  return (
    <div className="cart">
      <div className="checkout">
        <section className="panel" aria-labelledby="addr-h">
          <h2 id="addr-h" className="t-card">
            1. Delivery address
          </h2>
          {list.length ? (
            <fieldset className="radio-cards" form="checkout" aria-describedby={fe.addressId ? "addr-err" : undefined}>
              <legend className="visually-hidden">Choose an address</legend>
              {list.map((a) => (
                <label key={a.id} className="radio-card">
                  <input type="radio" name="addressId" value={a.id} defaultChecked={a.id === def?.id} form="checkout" />
                  <span>
                    <strong>{a.street}</strong>
                    <br />
                    {a.city}
                    {a.phone && ` · ${a.phone}`}
                  </span>
                </label>
              ))}
              {fe.addressId && (
                <p id="addr-err" className="field__error">
                  {fe.addressId}
                </p>
              )}
            </fieldset>
          ) : (
            <p>Add the address we should deliver to.</p>
          )}
          <details className="inline-form" open={!list.length}>
            <summary>Add a new address</summary>
            <form onSubmit={newAddress.onSubmit} noValidate>
              <Alert>{newAddress.error && !Object.keys(newAddress.fields).length ? newAddress.error : null}</Alert>
              <Field label="Street and building" name="street" error={newAddress.fields.street} required maxLength={150} autoComplete="street-address" />
              <div className="field-row">
                <Field label="City" name="city" error={newAddress.fields.city} required maxLength={60} autoComplete="address-level2" />
                <Field label="Phone for the courier" name="phone" error={newAddress.fields.phone} type="tel" autoComplete="tel" hint="Egyptian mobile, e.g. 01012345678" />
              </div>
              <SubmitButton busy={newAddress.busy} variant="ghost">
                Save address
              </SubmitButton>
            </form>
          </details>
        </section>

        <form id="checkout" className="panel" onSubmit={order.onSubmit} noValidate encType="multipart/form-data">
          <h2 className="t-card">2. Payment</h2>
          <Alert>{order.error}</Alert>
          <fieldset className="radio-cards">
            <legend className="visually-hidden">Payment method</legend>
            <label className="radio-card">
              <input type="radio" name="paymentMethod" value="CASH_ON_DELIVERY" checked={method === "CASH_ON_DELIVERY"} onChange={() => setMethod("CASH_ON_DELIVERY")} />
              <span>
                <strong>Cash on delivery</strong>
                <br />
                Pay the courier when your order arrives.
              </span>
            </label>
            <label className="radio-card">
              <input type="radio" name="paymentMethod" value="CARD" checked={method === "CARD"} onChange={() => setMethod("CARD")} />
              <span>
                <strong>Card</strong>
                <br />
                Test mode: no real money is charged.
              </span>
            </label>
          </fieldset>
          {method === "CARD" && (
            <div className="card-fields">
              <p className="t-caption">
                <Lock /> Card details go to the payment gateway only; we never store the number or security code. Test card: any valid number such as 4242 4242 4242 4242; 4000 0000 0000 0002 is always declined.
              </p>
              <Field label="Name on card" name="cardName" error={fe.cardName} autoComplete="cc-name" required />
              <Field label="Card number" name="cardNumber" error={fe.cardNumber} inputMode="numeric" autoComplete="cc-number" required maxLength={23} />
              <div className="field-row">
                <Field label="Expiry (MM/YY)" name="cardExpiry" error={fe.cardExpiry} autoComplete="cc-exp" placeholder="MM/YY" required maxLength={7} />
                <Field label="Security code" name="cardCvc" error={fe.cardCvc} inputMode="numeric" autoComplete="cc-csc" required maxLength={4} />
              </div>
            </div>
          )}

          {c.containsRx && (
            <>
              <h2 className="t-card">3. Prescription</h2>
              <Field
                label="Upload your prescription"
                name="prescription"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                error={fe.prescription}
                required
                hint="JPG, PNG or PDF, up to 5 MB. It is stored encrypted and only our pharmacists can open it."
              />
            </>
          )}

          <SubmitButton busy={order.busy} className="w-100">
            {method === "CARD" ? `Pay and place order` : "Place order"}
          </SubmitButton>
          <p className="t-caption t-muted">
            By placing the order you confirm the details are correct. You can cancel until the order ships. <Link href="/cart">Back to cart</Link>
          </p>
        </form>
      </div>

      <aside className="summary" aria-label="Order summary">
        <h2 className="t-card">Your order</h2>
        <ul className="mini-lines">
          {c.lines.map((l) => (
            <li key={l.productId}>
              <span>
                {l.quantity} × {l.name}
              </span>
              <span>{l.lineTotal} EGP</span>
              {(lineProblems[l.productId] || l.problem) && <span className="field__error">{lineProblems[l.productId] || l.problem}</span>}
            </li>
          ))}
        </ul>
        <Bill bill={c.bill} />
      </aside>
    </div>
  );
}
