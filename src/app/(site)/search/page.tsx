import { redirect } from "next/navigation";

/** /search (IMPL-01 catalog.search) is the shop with its filters. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
  redirect(`/medicine${q.size ? `?${q}` : ""}`);
}
