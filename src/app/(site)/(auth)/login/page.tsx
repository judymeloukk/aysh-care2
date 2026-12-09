import type { Metadata } from "next";
import { safeNext } from "../safe-next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <LoginForm next={safeNext(sp.next)} reason={typeof sp.reason === "string" ? sp.reason : null} />;
}
