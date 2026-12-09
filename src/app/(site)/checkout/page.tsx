import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { CustomerOnly } from "@/components/site/guard";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <>
      <PageHead eyebrow="Checkout" title="Delivery and payment" />
      <PageBody>
        <CustomerOnly>
          <CheckoutForm />
        </CustomerOnly>
      </PageBody>
    </>
  );
}
