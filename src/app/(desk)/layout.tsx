import type { Metadata } from "next";
import { DeskShell } from "@/components/desk/shell";

export const metadata: Metadata = { title: { default: "Desk", template: "%s · Aysh Care desk" }, robots: { index: false } };

/** Pharmacist and admin pages (UC-09..UC-12, UC-14, UC-15). */
export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return <DeskShell>{children}</DeskShell>;
}
