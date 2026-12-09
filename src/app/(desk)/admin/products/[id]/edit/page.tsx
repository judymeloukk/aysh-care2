import { ProductForm } from "@/components/desk/products";

export const metadata = { title: "Edit product" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductForm id={Number((await params).id) || 0} />;
}
