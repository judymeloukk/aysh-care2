import type { Metadata } from "next";
import { VerifyScreen } from "./verify-screen";

export const metadata: Metadata = { title: "Verify your e-mail" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = (await searchParams).token;
  return <VerifyScreen token={typeof t === "string" ? t : ""} />;
}
