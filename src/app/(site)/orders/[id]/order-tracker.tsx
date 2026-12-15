"use client";
// Order tracking (UC-07, SD-11; FR-061..FR-063): items, bill, payment, prescription review and the status timeline,
// updated live over Socket.IO when a pharmacist moves the order. Cancel while it has not shipped (UC-16).
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useLive } from "@/lib/live";
import { date, egp, PAYMENT_LABEL, STATUS_LABEL, TRACK_STEPS } from "@/lib/format";
import type { OrderDetail } from "@/lib/types";
import { Alert, Empty, Loading, StatusBadge } from "@/components/ui/kit";
import { toast } from "@/components/ui/toast";

export function OrderTracker({ id }: { id: number }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["order", id], queryFn: () => api<OrderDetail>(`/orders/${id}`) });
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useLive(true, {
    "order:status": (e) => {
      const ev = e as { orderId: number; status: keyof typeof STATUS_LABEL };
      if (ev.orderId !== id) return;
      qc.invalidateQueries({ queryKey: ["order", id] });
      toast(`Order update: ${STATUS_LABEL[ev.status] ?? ev.status}`, "info");
    },
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="We could not find this order." />;
  const o = q.data;
  const reached = new Set<string>(o.history.map((h) => (h.status === "AWAITING_RX" ? "PENDING" : h.status)));
  const cancel = async () => {
    setError(null);
    try {
      qc.setQueryData(["order", id], await api<OrderDetail>(`/orders/${id}/cancel`, { method: "POST", json: { reason } }));
      qc.invalidateQueries({ queryKey: ["orders"] });
      setCancelling(false);
      toast("Your order was cancelled.", "ok");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not cancel the order.");
    }
  };

  return (
    <div className="order">
      <div className="order__head">
        <div>
          <p className="t-caption t-muted">Order</p>
          <h2 className="t-sub">{o.orderNumber}</h2>
          <p className="t-caption t-muted">Placed {date(o.orderDate, true)}</p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      {o.status === "CANCELLED" ? (
        <Alert tone="info">This order was cancelled.{o.payment?.status === "REFUNDED" && " Your card payment was refunded."}</Alert>
      ) : (
        <ol className="track" aria-label="Order progress">
          {TRACK_STEPS.map((s) => (
            <li key={s} className={reached.has(s) ? "is-done" : ""} aria-current={o.status === s || (s === "PENDING" && o.status === "AWAITING_RX") ? "step" : undefined}>
              <span className="track__dot" aria-hidden="true" />
              <span>{s === "PENDING" && o.status === "AWAITING_RX" ? STATUS_LABEL.AWAITING_RX : STATUS_LABEL[s]}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="order__grid">
        <section className="panel" aria-labelledby="items-h">
          <h3 id="items-h" className="t-card">
            Items
          </h3>
          <ul className="mini-lines">
            {o.items.map((i) => (
              <li key={i.id}>
                <span>
                  {i.quantity} × {i.product.name}
                  {i.product.requiresPrescription && <span className="tag-mini">Rx</span>}
                </span>
                <span>{egp(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="bill">
            <div>
              <dt>Subtotal</dt>
              <dd>{egp(o.subtotal)}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>{Number(o.deliveryFee) ? egp(o.deliveryFee) : "Free"}</dd>
            </div>
            <div className="bill__total">
              <dt>Total</dt>
              <dd>{egp(o.totalAmount)}</dd>
            </div>
          </dl>
          <Link href={`/orders/${o.id}/invoice`} className="link-quiet">
            Printable invoice
          </Link>
        </section>

        <section className="panel" aria-labelledby="hist-h">
          <h3 id="hist-h" className="t-card">
            History
          </h3>
          <ol className="history">
            {o.history.map((h) => (
              <li key={h.id}>
                <strong>{STATUS_LABEL[h.status]}</strong>
                <span className="t-caption t-muted">{date(h.changedAt, true)}</span>
                {h.note && <span className="t-caption">{h.note}</span>}
              </li>
            ))}
          </ol>
          <dl className="kv">
            <div>
              <dt>Payment</dt>
              <dd>
                {PAYMENT_LABEL[o.paymentMethod]}
                {o.payment && ` · ${o.payment.status.toLowerCase()}`}
              </dd>
            </div>
            <div>
              <dt>Deliver to</dt>
              <dd>
                {o.shippingAddress}
                {o.shippingPhone && ` · ${o.shippingPhone}`}
              </dd>
            </div>
            {o.prescription && (
              <div>
                <dt>Prescription</dt>
                <dd>
                  {o.prescription.status === "PENDING" && "Waiting for the pharmacist"}
                  {o.prescription.status === "APPROVED" && (o.prescription.reviewer ? "Approved by our pharmacist" : "Approved by our automatic prescription check")}
                  {o.prescription.status === "REJECTED" && `Not accepted: ${o.prescription.reviewNote ?? ""}`}
                  {" · "}
                  <a href={`/api/v1/orders/${o.id}/prescription`} target="_blank" rel="noopener">
                    View file
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      {o.canCancel && (
        <section className="panel panel--quiet">
          {cancelling ? (
            <div className="cancel-box">
              <Alert>{error}</Alert>
              <label htmlFor="reason" className="field__label">
                Why are you cancelling? (optional)
              </label>
              <textarea id="reason" className="field__control" rows={2} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="actions">
                <button type="button" className="btn-solid btn-solid--danger" onClick={cancel}>
                  Cancel the order
                </button>
                <button type="button" className="link-quiet" onClick={() => setCancelling(false)}>
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="link-quiet" onClick={() => setCancelling(true)}>
              Cancel this order
            </button>
          )}
        </section>
      )}
    </div>
  );
}
