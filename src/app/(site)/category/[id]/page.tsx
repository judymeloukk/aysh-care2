import { redirect } from "next/navigation";

/** /category/:id (IMPL-01 catalog.category) shows the shop filtered to that category. */
export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/shop?category=${Number((await params).id) || ""}`);
}
