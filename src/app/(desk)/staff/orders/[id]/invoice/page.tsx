import { Invoice } from "@/components/shop/invoice";

export const metadata = { title: "Invoice" };

export default async function StaffInvoice({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id) || 0;
  return <Invoice id={id} source={`/staff/orders/${id}`} back={`../${id}`} />;
}
