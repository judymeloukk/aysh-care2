import { redirect } from "next/navigation";

/** Order links in e-mails point here; the order page lives at /orders/:id. */
export default async function AccountOrder({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/orders/${Number((await params).id) || ""}`);
}
