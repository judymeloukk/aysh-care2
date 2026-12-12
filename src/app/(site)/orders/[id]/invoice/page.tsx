import type { Metadata } from "next";
import { CustomerOnly } from "@/components/site/guard";
import { Invoice } from "@/components/shop/invoice";

export const metadata: Metadata = { title: "Invoice" };

/** Printable invoice (IMPL-01 orders.invoice; FR-035, TC-27). */
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id) || 0;
  return (
    <main id="main" className="invoice-page">
      <CustomerOnly>
        <Invoice id={id} source={`/orders/${id}`} back={`/orders/${id}`} />
      </CustomerOnly>
    </main>
  );
}
