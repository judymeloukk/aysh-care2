import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { CustomerOnly } from "@/components/site/guard";
import { OrdersList } from "./orders-list";

export const metadata: Metadata = { title: "Your orders" };

export default function OrdersPage() {
  return (
    <>
      <PageHead eyebrow="Orders" title="Your orders" />
      <PageBody>
        <CustomerOnly>
          <OrdersList />
        </CustomerOnly>
      </PageBody>
    </>
  );
}
