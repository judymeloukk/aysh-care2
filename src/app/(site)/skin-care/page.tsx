import type { Metadata } from "next";
import { SkinCareShowcase } from "@/components/skin-care/showcase";
import { serverGet } from "@/lib/server-api";
import type { Product } from "@/lib/types";

export const metadata: Metadata = { title: "Skin Care" };
export const dynamic = "force-dynamic";

/** Skin care line: the Medicube range shown as 3D products on a turning wheel, buyable from the detail view. */
export default async function SkinCarePage() {
  const { items } = await serverGet<{ items: Product[] }>("/products/skin-care");
  return <SkinCareShowcase products={items} />;
}
