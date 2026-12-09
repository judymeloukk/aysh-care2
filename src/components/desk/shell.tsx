"use client";
// Staff/admin desk frame: sidebar by role, live notifications for new orders, prescriptions and low stock
// (Socket.IO "staff" room), and the role check. The API enforces the same roles on every request (NFR-012).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useLive } from "@/lib/live";
import { useLogout } from "@/lib/session";
import type { Dashboard } from "@/lib/types";
import { RoleGate } from "@/components/site/guard";
import { Logo } from "@/components/ui/brand";
import { Close, Menu } from "@/components/ui/icons";
import { toast } from "@/components/ui/toast";

/** "/admin" or "/staff": the desk section the current page lives in, so shared pages link inside it. */
export function useDeskBase() {
  const path = usePathname();
  return path.startsWith("/admin") ? "/admin" : "/staff";
}

export function DeskShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const adminOnly = path.startsWith("/admin");
  return (
    <RoleGate roles={adminOnly ? ["ADMIN"] : ["PHARMACIST", "ADMIN"]}>
      {(user) => (
        <Frame role={user.role} name={user.fullName}>
          {children}
        </Frame>
      )}
    </RoleGate>
  );
}

function Frame({ role, name, children }: { role: string; name: string; children: ReactNode }) {
  const path = usePathname();
  const qc = useQueryClient();
  const logout = useLogout();
  // The menu is open only on the page where it was opened, so it closes itself on navigation.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const base = role === "ADMIN" ? "/admin" : "/staff";
  const dash = useQuery({ queryKey: ["dashboard", 30], queryFn: () => api<Dashboard>("/staff/dashboard?days=30"), refetchInterval: 120_000 });

  const refresh = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  useLive(true, {
    "order:created": (e) => {
      const ev = e as { orderNumber?: string };
      toast(`New order ${ev.orderNumber ?? ""}`.trim(), "info");
      refresh("dashboard", "staff-orders");
    },
    "order:updated": () => refresh("dashboard", "staff-orders", "staff-order"),
    "prescription:pending": () => {
      toast("A prescription is waiting for review.", "info");
      refresh("dashboard", "prescriptions");
    },
    "stock:low": (e) => {
      const ev = e as { name?: string };
      toast(`Low stock: ${ev.name ?? "a product"}`, "error");
      refresh("dashboard", "inventory");
    },
  });

  const t = dash.data?.totals;
  const groups: Array<{ title: string; links: Array<{ href: string; label: string; count?: number }> }> = [
    {
      title: "Pharmacy",
      links: [
        { href: base, label: "Dashboard" },
        { href: `${base}/orders`, label: "Orders" },
        { href: `${base}/prescriptions`, label: "Prescriptions", count: t?.pendingRx },
        { href: `${base}/inventory`, label: "Inventory", count: t?.lowStock },
      ],
    },
  ];
  if (role === "ADMIN")
    groups.push({
      title: "Admin",
      links: [
        { href: "/admin/products", label: "Products" },
        { href: "/admin/categories", label: "Categories" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/settings", label: "Settings" },
        { href: "/admin/audit", label: "Audit log" },
      ],
    });
  const current = (href: string) => (href === base ? path === base : path.startsWith(href)) ? ("page" as const) : undefined;

  return (
    <div className="desk">
      <aside className="desk__side" data-open={open}>
        <div className="desk__top">
          <Logo href={base} label="Aysh Care" />
          <button type="button" className="btn-solid btn-solid--ghost btn-solid--sm desk__menu" style={{ color: "#fff" }} aria-expanded={open} onClick={() => setOpenAt(open ? null : path)} aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <Close /> : <Menu />}
          </button>
        </div>
        <nav className="desk__collapsible" aria-label="Desk">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="desk__group">{g.title}</p>
              <ul className="desk__nav">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} aria-current={current(l.href)}>
                      {l.label}
                      {!!l.count && (
                        <span className="desk__count" aria-label={`${l.count} waiting`}>
                          {l.count}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="desk__user desk__collapsible">
          <span>
            {name} · {role === "ADMIN" ? "Admin" : "Pharmacist"}
          </span>
          <Link href="/" className="link-quiet">
            View the shop
          </Link>
          <button type="button" className="link-quiet" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>
      <main id="main" className="desk__main">
        {children}
      </main>
    </div>
  );
}

export function DeskTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="desk__top">
      <h1 className="t-sub">{title}</h1>
      {children}
    </div>
  );
}
