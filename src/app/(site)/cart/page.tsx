import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { CartScreen } from "./cart-screen";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <>
      <PageHead eyebrow="Cart" title="Your cart" />
      <PageBody>
        <CartScreen />
      </PageBody>
    </>
  );
}
