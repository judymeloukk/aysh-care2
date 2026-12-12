"use client";
// Order history (UC-07; FR-061), newest first, paginated on the server. Status changes arrive live.
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { useLive } from "@/lib/live";
import { date, egp, PAYMENT_LABEL, plural } from "@/lib/format";
import type { OrderRow, Paged } from "@/lib/types";
import { Empty, Loading, Pager, StatusBadge } from "@/components/ui/kit";
import { PillLink } from "@/components/ui/brand";

export function OrdersList() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["orders", page], queryFn: () => api<Paged<OrderRow>>(`/orders?page=${page}`) });
  useLive(true, { "order:status": () => qc.invalidateQueries({ queryKey: ["orders"] }) });
  if (q.isLoading || !q.data) return <Loading />;
  if (!q.data.total)
    return (
      <Empty title="You have no orders yet.">
        <PillLink href="/medicine">Start shopping</PillLink>
      </Empty>
    );
  return (
    <>
      <ul className="order-list">
        {q.data.items.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="order-row">
              <span className="order-row__num">{o.orderNumber}</span>
              <span>{date(o.orderDate)}</span>
              <span>{plural(o._count?.items ?? 0, "item")}</span>
              <span>{PAYMENT_LABEL[o.paymentMethod]}</span>
              <span className="order-row__total">{egp(o.totalAmount)}</span>
              <StatusBadge status={o.status} />
            </Link>
          </li>
        ))}
      </ul>
      <Pager page={q.data.page} totalPages={q.data.totalPages} onPage={setPage} />
    </>
  );
}
