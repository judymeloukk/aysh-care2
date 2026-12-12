"use client";
// Staff order list (UC-10; FR-057): filter by status, date range, customer and payment, server-side pagination.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { date, egp, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/format";
import type { OrderRow, OrderStatus, Paged } from "@/lib/types";
import { Empty, Loading, Pager, StatusBadge } from "@/components/ui/kit";
import { DeskTitle, useDeskBase } from "./shell";

const STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

export function OrdersDesk() {
  const base = useDeskBase();
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ ...filters, page: String(page) });
  const q = useQuery({ queryKey: ["staff-orders", qs.toString()], queryFn: () => api<Paged<OrderRow>>(`/staff/orders?${qs}`) });

  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => {
      if (typeof v === "string" && v.trim()) f[k] = v.trim();
    });
    setFilters(f);
    setPage(1);
  };

  return (
    <>
      <DeskTitle title="Orders" />
      <form className="toolbar" onSubmit={apply} role="search" aria-label="Filter orders">
        <div className="field">
          <label className="field__label" htmlFor="o-customer">
            Order no., name, e-mail or phone
          </label>
          <input id="o-customer" name="customer" className="field__control" maxLength={100} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="o-status">
            Status
          </label>
          <select id="o-status" name="status" className="field__control" defaultValue="">
            <option value="">Any</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="o-payment">
            Payment
          </label>
          <select id="o-payment" name="payment" className="field__control" defaultValue="">
            <option value="">Any</option>
            <option value="CARD">Card</option>
            <option value="CASH_ON_DELIVERY">Cash on delivery</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="o-from">
            From
          </label>
          <input id="o-from" name="from" type="date" className="field__control" />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="o-to">
            To
          </label>
          <input id="o-to" name="to" type="date" className="field__control" />
        </div>
        <button type="submit" className="btn-solid btn-solid--dark">
          Filter
        </button>
      </form>
      {q.isLoading || !q.data ? (
        <Loading />
      ) : !q.data.total ? (
        <Empty title="No orders match these filters." />
      ) : (
        <>
          <p className="t-caption t-muted" aria-live="polite">
            {q.data.total} orders
          </p>
          <div className="table-wrap" tabIndex={0}>
            <table className="table-data">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Payment</th>
                  <th>Prescription</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`${base}/orders/${o.id}`}>{o.orderNumber}</Link>
                    </td>
                    <td>{date(o.orderDate, true)}</td>
                    <td>
                      {o.user?.fullName}
                      <br />
                      <span className="t-caption t-muted">{o.user?.email}</span>
                    </td>
                    <td>{PAYMENT_LABEL[o.paymentMethod]}</td>
                    <td>{o.prescription ? o.prescription.status.toLowerCase() : "—"}</td>
                    <td className="num">{egp(o.totalAmount)}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={q.data.page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  );
}
