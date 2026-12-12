"use client";
// Client-side role check for protected pages. The server API enforces the same rules (FR-010, NFR-012); this only
// decides what to show while the page loads and where to send someone who should not be here.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSession } from "@/lib/session";
import type { Role, SessionUser } from "@/lib/types";
import { Loading } from "@/components/ui/kit";

export function RoleGate({ roles, children }: { roles: Role[]; children: (user: SessionUser) => ReactNode }) {
  const { data: user, isLoading } = useSession();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!isLoading && user === null) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [isLoading, user, router, path]);
  if (isLoading || !user) return <Loading />;
  if (!roles.includes(user.role)) {
    return (
      <div className="empty">
        <h2 className="t-card">This page is not available for your account.</h2>
        <p>
          You are logged in as {user.fullName} ({user.role.toLowerCase()}).{" "}
          <Link href={user.role === "CUSTOMER" ? "/medicine" : user.role === "ADMIN" ? "/admin" : "/staff"}>Go to your start page</Link>.
        </p>
      </div>
    );
  }
  return <>{children(user)}</>;
}

/** Customer-only wrapper usable from server pages. */
export function CustomerOnly({ children }: { children: ReactNode }) {
  return <RoleGate roles={["CUSTOMER"]}>{() => children}</RoleGate>;
}
