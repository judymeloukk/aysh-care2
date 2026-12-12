import { UserDetailDesk } from "@/components/desk/admin";

export const metadata = { title: "User" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <UserDetailDesk id={Number((await params).id) || 0} />;
}
