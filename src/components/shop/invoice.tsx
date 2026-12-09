"use client";
// Printable invoice: prices are the ones frozen on the order (FR-034), not today's catalogue prices.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { date, egp, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/format";
import { STORE_FACTS } from "@/lib/store-facts";
import type { OrderDetail } from "@/lib/types";
import { LogoMark } from "@/components/ui/brand";
import { Empty, Loading } from "@/components/ui/kit";

export function Invoice({ id, source, back }: { id: number; source: string; back: string }) {
  const q = useQuery({ queryKey: ["invoice", source], queryFn: () => api<OrderDetail>(source) });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="We could not find this order." />;
  const o = q.data;
  return (
    <article className="invoice" aria-label={`Invoice for order ${o.orderNumber}`}>
      <div className="invoice__tools no-print">
        <Link href={back} className="link-quiet">
          ← Back to the order
        </Link>
        <button type="button" className="btn-solid btn-solid--dark" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <header className="invoice__head">
        <div className="invoice__brand">
          <LogoMark />
          <div>
            <strong>Aysh Care</strong>
            <br />
            Licence {STORE_FACTS.licenceNumber} · {STORE_FACTS.phone} · {STORE_FACTS.email}
          </div>
        </div>
        <div className="invoice__meta">
          <h1>Invoice</h1>
          <p>
            Order {o.orderNumber}
            <br />
            {date(o.orderDate, true)}
            <br />
            Status: {STATUS_LABEL[o.status]}
          </p>
        </div>
      </header>
      <section className="invoice__to">
        <h2>Billed to</h2>
        <p>
          {o.user.fullName}
          <br />
          {o.shippingAddress}
          {o.shippingPhone && (
            <>
              <br />
              {o.shippingPhone}
            </>
          )}
        </p>
      </section>
      <table className="table-plain">
        <caption className="visually-hidden">Items in order {o.orderNumber}</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="num">
              Qty
            </th>
            <th scope="col" className="num">
              Unit price
            </th>
            <th scope="col" className="num">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i) => (
            <tr key={i.id}>
              <td>
                {i.product.name}
                {i.product.dosageForm && <span className="t-muted"> · {i.product.dosageForm}</span>}
              </td>
              <td className="num">{i.quantity}</td>
              <td className="num">{egp(i.unitPrice)}</td>
              <td className="num">{egp(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>
              Subtotal
            </th>
            <td className="num">{egp(o.subtotal)}</td>
          </tr>
          <tr>
            <th scope="row" colSpan={3}>
              Delivery
            </th>
            <td className="num">{Number(o.deliveryFee) ? egp(o.deliveryFee) : "Free"}</td>
          </tr>
          <tr className="invoice__total">
            <th scope="row" colSpan={3}>
              Total
            </th>
            <td className="num">{egp(o.totalAmount)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="t-caption">
        Payment: {PAYMENT_LABEL[o.paymentMethod]}
        {o.payment && ` (${o.payment.status.toLowerCase()}${o.payment.transactionRef ? `, ref ${o.payment.transactionRef}` : ""})`}. 
      </p>
    </article>
  );
}
