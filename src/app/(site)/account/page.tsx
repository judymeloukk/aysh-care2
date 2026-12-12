import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { CustomerOnly } from "@/components/site/guard";
import { AccountScreen } from "./account-screen";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <>
      <PageHead eyebrow="Account" title="My account" />
      <PageBody>
        <CustomerOnly>
          <AccountScreen />
        </CustomerOnly>
      </PageBody>
    </>
  );
}
