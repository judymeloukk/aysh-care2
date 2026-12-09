import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { CustomerOnly } from "@/components/site/guard";
import { OrderTracker } from "./order-tracker";

export const metadata: Metadata = { title: "Order details" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id) || 0;
  return (
    <>
      <PageHead eyebrow="Order" title="Track your order" />
      <PageBody>
        <CustomerOnly>
          <OrderTracker id={id} />
        </CustomerOnly>
      </PageBody>
    </>
  );
}
