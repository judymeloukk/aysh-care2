import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { CustomerOnly } from "@/components/site/guard";
import { DoneScreen } from "./done-screen";

export const metadata: Metadata = { title: "Order placed" };

export default async function DonePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id) || 0;
  return (
    <>
      <PageHead eyebrow="Thank you" title="Your order is in." />
      <PageBody narrow>
        <CustomerOnly>
          <DoneScreen id={id} />
        </CustomerOnly>
      </PageBody>
    </>
  );
}
