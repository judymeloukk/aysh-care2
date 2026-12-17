"use client";
// Staff order details (UC-09, UC-10, SD-08; FR-052..FR-060): review the prescription (approve / reject with a
// reason), move the order to the next allowed status (SM-01), or cancel it with a reason (refund + stock restore).
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { date, egp, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/format";
import type { CopilotReport, OrderDetail, OrderStatus } from "@/lib/types";
import { Alert, Empty, Loading, StatusBadge } from "@/components/ui/kit";
import { toast } from "@/components/ui/toast";
import { DeskTitle, useDeskBase } from "./shell";

const ACTION: Partial<Record<OrderStatus, string>> = { CONFIRMED: "Confirm the order", SHIPPED: "Mark as out for delivery", DELIVERED: "Mark as delivered" };

const AI_LABEL = { APPROVE: "would approve", REJECT: "would reject", UNSURE: "is not sure", ERROR: "was not available" } as const;

/** What the AI prescription check said. Shown to staff when the AI left the decision to a pharmacist, or after it decided. */
export function AiNote({ decision, confidence, reason }: { decision: keyof typeof AI_LABEL | null; confidence: string | null; reason: string | null }) {
  if (!decision) return null;
  return (
    <p className="ai-note">
      <span className="tag-mini">AI check</span> The AI {AI_LABEL[decision]}
      {confidence !== null && decision !== "ERROR" && ` (${Math.round(Number(confidence) * 100)}% sure)`}
      {reason && <>: {reason}</>}
    </p>
  );
}

const SEVERITY = { MAJOR: "Serious", MODERATE: "Check", INFO: "Note" } as const;
const KIND = { INTERACTION: "Interaction", DUPLICATE: "Same active ingredient", ALLERGY: "Allergy", CONDITION: "Long-term condition" } as const;

/** Pharmacist co-pilot: automatic checks of this order against the drug data. The pharmacist still decides. */
export function CopilotPanel({ orderId, refreshKey }: { orderId: number; refreshKey?: string }) {
  const base = useDeskBase();
  const q = useQuery({ queryKey: ["copilot", orderId, refreshKey], queryFn: () => api<CopilotReport>(`/staff/orders/${orderId}/copilot`) });
  if (!q.data) return null;
  const r = q.data;
  return (
    <section className="panel copilot" aria-labelledby="copilot-h">
      <div className="copilot__head">
        <h2 id="copilot-h" className="t-card">
          Pharmacist co-pilot
        </h2>
        <span className="tag-mini">Automatic checks</span>
      </div>
      <p className="t-caption t-muted">
        Checked {r.checked.length} {r.checked.length === 1 ? "medicine" : "medicines"} in this order
        {r.earlierMedicines > 0 && `, ${r.earlierMedicines} from the customer's orders in the last ${r.historyDays} days`} and{" "}
        {r.allergies.length ? `the customer's allergies (${r.allergies.join("; ")})` : "the customer's allergies (none declared)"} and{" "}
        {r.conditions.length ? `long-term conditions (${r.conditions.join("; ")})` : "long-term conditions (none declared)"}.
      </p>
      {r.findings.length === 0 ? (
        <p className="copilot__clear">
          No interactions, repeated active ingredients, allergy or condition matches found. This list is not complete: use your own judgement.
        </p>
      ) : (
        <ul className="copilot__list">
          {r.findings.map((f, i) => (
            <li key={i} className={`finding finding--${f.severity.toLowerCase()}`}>
              <div className="finding__head">
                <span className="finding__sev">{SEVERITY[f.severity]}</span>
                <span className="finding__kind">{KIND[f.kind]}</span>
              </div>
              <strong className="finding__title">{f.title}</strong>
              <p>{f.message}</p>
              <p>
                <b>What to do:</b> {f.advice}
              </p>
              {(f.earlierOrder || f.source) && (
                <p className="t-caption">
                  {f.earlierOrder && (
                    <>
                      Earlier order:{" "}
                      <Link href={`${base}/orders/${f.earlierOrder.id}`}>
                        {f.earlierOrder.orderNumber}
                      </Link>{" "}
                      ({date(f.earlierOrder.orderDate)})
                    </>
                  )}
                  {f.earlierOrder && f.source && " · "}
                  {f.source && (
                    <a href={f.source.url} target="_blank" rel="noopener">
                      Source: {f.source.label}
                    </a>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {r.alternatives.length > 0 && (
        <div className="copilot__alts">
          <h3 className="copilot__alts-h">Smart alternatives</h3>
          {r.alternatives.map((a) => (
            <p key={a.productId} className="alt-line">
              <b>{a.name}</b> is {a.inStock === 0 ? "now out of stock" : `running low (${a.inStock} left)`}. Same active ingredient and strength in stock:{" "}
              {a.options.map((o, i) => (
                <span key={o.id}>
                  {i > 0 && ", "}
                  <Link href={`${base}/inventory?q=${encodeURIComponent(o.name)}`}>{o.name}</Link> ({o.manufacturer ?? "generic"}, {egp(o.price)}, {o.inStock} in stock)
                </span>
              ))}
              .
            </p>
          ))}
        </div>
      )}
      {r.notChecked.length > 0 && <p className="t-caption t-muted">No drug data for: {r.notChecked.join(", ")}.</p>}
    </section>
  );
}

export function PrescriptionFile({ id, name, type }: { id: number; name: string | null; type: string | null }) {
  const src = `/api/v1/staff/prescriptions/${id}/file`;
  return (
    <div className="rx-file">
      {type === "application/pdf" ? (
        <iframe src={src} title={`Prescription ${name ?? ""}`} className="rx-preview" style={{ height: 480 }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Prescription uploaded by the customer${name ? ` (${name})` : ""}`} className="rx-preview" />
      )}
      <a href={src} target="_blank" rel="noopener" className="link-quiet">
        Open the file in a new tab
      </a>
    </div>
  );
}

export function OrderDesk({ id }: { id: number }) {
  const base = useDeskBase();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["staff-order", id], queryFn: () => api<OrderDetail>(`/staff/orders/${id}`) });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Order not found." />;
  const o = q.data;

  const run = async (path: string, body: object, done: string) => {
    setBusy(true);
    setError(null);
    try {
      qc.setQueryData(["staff-order", id], await api<OrderDetail>(`/staff/orders/${id}${path}`, { method: "POST", json: body }));
      ["dashboard", "staff-orders", "prescriptions"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast(done, "ok");
      setNote("");
      setReason("");
      setRejecting(false);
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.details ?? {})[0] ?? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const rxPending = o.status === "AWAITING_RX" && o.prescription?.status === "PENDING";
  const next = o.nextStatus ? [o.nextStatus] : [];

  return (
    <>
      <DeskTitle title={`Order ${o.orderNumber}`}>
        <div className="actions">
          <StatusBadge status={o.status} />
          <Link href={`${base}/orders/${o.id}/invoice`} className="link-quiet">
            Invoice
          </Link>
          <Link href={`${base}/orders`} className="link-quiet">
            All orders
          </Link>
        </div>
      </DeskTitle>
      <Alert>{error}</Alert>

      <CopilotPanel orderId={o.id} refreshKey={o.status} />

      {rxPending && (
        <section className="panel" aria-labelledby="rx-h">
          <h2 id="rx-h" className="t-card">
            Prescription check
          </h2>
          <AiNote decision={o.prescription!.aiDecision} confidence={o.prescription!.aiConfidence} reason={o.prescription!.aiReason} />
          <PrescriptionFile id={o.prescription!.id} name={o.prescription!.originalName} type={o.prescription!.contentType} />
          {rejecting ? (
            <div className="cancel-box">
              <label htmlFor="rx-reason" className="field__label">
                Reason the customer will see (required)
              </label>
              <textarea id="rx-reason" className="field__control" rows={2} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="actions">
                <button type="button" className="btn-solid btn-solid--danger" disabled={busy || !reason.trim()} onClick={() => run("/prescription/reject", { reason }, "Prescription rejected; the order was cancelled.")}>
                  Reject and cancel the order
                </button>
                <button type="button" className="link-quiet" onClick={() => setRejecting(false)}>
                  Back
                </button>
              </div>
            </div>
          ) : (
            <div className="actions">
              <button type="button" className="btn-solid btn-solid--dark" disabled={busy} onClick={() => run("/prescription/approve", {}, "Prescription approved; the order is confirmed.")}>
                Approve prescription
              </button>
              <button type="button" className="btn-solid btn-solid--ghost" disabled={busy} onClick={() => setRejecting(true)}>
                Reject…
              </button>
            </div>
          )}
        </section>
      )}

      {!rxPending && (next.length > 0 || o.canCancel) && (
        <section className="panel" aria-labelledby="act-h">
          <h2 id="act-h" className="t-card">
            Next step
          </h2>
          <label htmlFor="note" className="field__label">
            Note for the history (optional)
          </label>
          <input id="note" className="field__control" maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="actions">
            {next.map((s) => (
              <button key={s} type="button" className="btn-solid btn-solid--dark" disabled={busy} onClick={() => run("/status", { status: s, note }, `Order moved to ${STATUS_LABEL[s]}.`)}>
                {ACTION[s] ?? STATUS_LABEL[s]}
              </button>
            ))}
            {o.canCancel && (
              <button
                type="button"
                className="btn-solid btn-solid--ghost"
                disabled={busy || !note.trim()}
                title={note.trim() ? undefined : "Write the reason in the note first"}
                onClick={() => run("/cancel", { reason: note }, "Order cancelled.")}
              >
                Cancel the order (note = reason)
              </button>
            )}
          </div>
        </section>
      )}

      <div className="order__grid">
        <section className="panel" aria-labelledby="items-h">
          <h2 id="items-h" className="t-card">
            Items
          </h2>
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
        </section>
        <section className="panel" aria-labelledby="cust-h">
          <h2 id="cust-h" className="t-card">
            Customer and delivery
          </h2>
          <dl className="kv">
            <div>
              <dt>Customer</dt>
              <dd>
                {o.user.fullName}
                <br />
                {o.user.email}
                {o.user.phone && ` · ${o.user.phone}`}
              </dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>
                {o.shippingAddress}
                {o.shippingPhone && ` · ${o.shippingPhone}`}
              </dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>
                {PAYMENT_LABEL[o.paymentMethod]}
                {o.payment && ` · ${o.payment.status.toLowerCase()}`}
                {o.payment?.transactionRef && ` · ${o.payment.transactionRef}`}
              </dd>
            </div>
            {o.prescription && (
              <div>
                <dt>Prescription</dt>
                <dd>
                  {o.prescription.status.toLowerCase()}
                  {o.prescription.reviewer && ` by ${o.prescription.reviewer.fullName}`}
                  {!o.prescription.reviewer && o.prescription.status !== "PENDING" && o.prescription.aiDecision && " by the AI check"}
                  {o.prescription.aiDecision && o.prescription.aiConfidence !== null && o.prescription.status !== "PENDING" &&
                    ` (${Math.round(Number(o.prescription.aiConfidence) * 100)}% sure)`}
                  {o.prescription.reviewNote && ` · ${o.prescription.reviewNote}`}
                  {!rxPending && (
                    <>
                      {" · "}
                      <a href={`/api/v1/staff/prescriptions/${o.prescription.id}/file`} target="_blank" rel="noopener">
                        View file
                      </a>
                    </>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </section>
        <section className="panel" aria-labelledby="hist-h">
          <h2 id="hist-h" className="t-card">
            History
          </h2>
          <ol className="history">
            {o.history.map((h) => (
              <li key={h.id}>
                <strong>{STATUS_LABEL[h.status]}</strong>
                <span className="t-caption t-muted">
                  {date(h.changedAt, true)}
                  {h.user && ` · ${h.user.fullName}`}
                </span>
                {h.note && <span className="t-caption">{h.note}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
