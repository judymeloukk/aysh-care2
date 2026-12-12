import { OrderDesk } from "@/components/desk/order-detail";

export const metadata = { title: "Order" };

export default async function StaffOrder({ params }: { params: Promise<{ id: string }> }) {
  return <OrderDesk id={Number((await params).id) || 0} />;
}
