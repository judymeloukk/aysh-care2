"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { egp, PAYMENT_LABEL } from "@/lib/format";
import type { OrderDetail } from "@/lib/types";
import { Empty, Loading, StatusBadge } from "@/components/ui/kit";
import { PillLink } from "@/components/ui/brand";

/** Confirmation after checkout (IMPL-01 checkout.done; FR-042). */
export function DoneScreen({ id }: { id: number }) {
  const q = useQuery({ queryKey: ["order", id], queryFn: () => api<OrderDetail>(`/orders/${id}`) });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="We could not find this order." />;
  const o = q.data;
  return (
    <div className="panel done">
      <p className="t-caption t-muted">Order number</p>
      <p className="done__number">{o.orderNumber}</p>
      <StatusBadge status={o.status} />
      <p>
        {o.status === "AWAITING_RX"
          ? "Our pharmacist will check your prescription. We will e-mail you when it is approved and the order is confirmed."
          : "We sent a confirmation to your e-mail address."}
      </p>
      <dl className="kv">
        <div>
          <dt>Total</dt>
          <dd>{egp(o.totalAmount)}</dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>{PAYMENT_LABEL[o.paymentMethod]}</dd>
        </div>
        <div>
          <dt>Deliver to</dt>
          <dd>{o.shippingAddress}</dd>
        </div>
      </dl>
      <div className="actions">
        <PillLink href={`/orders/${o.id}`}>Track this order</PillLink>
        <Link href="/medicine" className="link-quiet">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
