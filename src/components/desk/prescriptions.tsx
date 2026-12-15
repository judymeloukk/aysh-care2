"use client";
// Prescription queue (UC-09, SD-08; FR-052): orders waiting for a pharmacist, oldest first. New uploads arrive live.
// With the AI prescription check on, only the prescriptions the AI could not decide stay here, with its note.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { date, egp, PAYMENT_LABEL } from "@/lib/format";
import type { PendingPrescription } from "@/lib/types";
import { Empty, Loading } from "@/components/ui/kit";
import { AiNote } from "./order-detail";
import { DeskTitle, useDeskBase } from "./shell";

export function PrescriptionQueue() {
  const base = useDeskBase();
  const q = useQuery({ queryKey: ["prescriptions"], queryFn: () => api<{ items: PendingPrescription[] }>("/staff/prescriptions") });
  return (
    <>
      <DeskTitle title="Prescriptions to review" />
      {q.isLoading || !q.data ? (
        <Loading />
      ) : !q.data.items.length ? (
        <Empty title="Nothing to review.">
          <p>New prescriptions appear here as soon as a customer uploads one.</p>
        </Empty>
      ) : (
        <ul className="order-list">
          {q.data.items.map((p) => (
            <li key={p.id} className="panel rx-card">
              <div>
                <h2 className="t-card">
                  <Link href={`${base}/orders/${p.orderId}`}>{p.order.orderNumber}</Link>
                </h2>
                <p className="t-caption t-muted">
                  {p.order.user.fullName} · {p.order.user.email} · uploaded {date(p.uploadedAt, true)}
                </p>
                <p>
                  Prescription items: {p.order.items.map((i) => `${i.quantity} × ${i.product.name}`).join(", ")}
                  <br />
                  Order total {egp(p.order.totalAmount)} · {PAYMENT_LABEL[p.order.paymentMethod]}
                </p>
                <AiNote decision={p.aiDecision} confidence={p.aiConfidence} reason={p.aiReason} />
              </div>
              <Link href={`${base}/orders/${p.orderId}`} className="btn-solid btn-solid--dark">
                Review
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
