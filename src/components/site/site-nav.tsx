"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo, PillLink } from "@/components/ui/brand";
import { Cart, Close, Menu, Search } from "@/components/ui/icons";
import { useCartCount, useSession } from "@/lib/session";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/medicine", label: "Medicine" },
  { href: "/skin-care", label: "Skin Care" },
  { href: "/prescriptions", label: "Prescriptions" },
  { href: "/#delivery", label: "Delivery" },
];

function accountLink(role?: string) {
  if (role === "ADMIN") return { href: "/admin", label: "Admin" };
  if (role === "PHARMACIST") return { href: "/staff", label: "Staff desk" };
  if (role === "CUSTOMER") return { href: "/account", label: "My account" };
  return { href: "/login", label: "Log in" };
}

/** Floating white pill nav that sits inside the top slab of every public page (reference section 1). */
export function SiteNav() {
  const path = usePathname();
  // The menu is open only on the page where it was opened, so it closes itself on navigation.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const { data: user } = useSession();
  const count = useCartCount(user?.role === "CUSTOMER");
  const account = accountLink(user?.role);

  const current = (href: string) => {
    if (href.includes("#")) return undefined;
    const on = href === "/" ? path === "/" : path.startsWith(href);
    return on ? ("page" as const) : undefined;
  };

  return (
    <nav className="site-nav" aria-label="Main">
      <Logo />
      <ul className="site-nav__links">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} aria-current={current(l.href)}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="site-nav__end">
        <Link href="/medicine?focus=search" className="site-nav__icon" aria-label="Search medicines">
          <Search />
        </Link>
        {(!user || user.role === "CUSTOMER") && (
          <Link href="/cart" className="site-nav__icon" aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
            <Cart />
            {count > 0 && <span className="site-nav__count">{count}</span>}
          </Link>
        )}
        <Link href={account.href} className="site-nav__account">
          {account.label}
        </Link>
        <PillLink href="/medicine" size="sm" className="site-nav__cta">
          Shop now
        </PillLink>
        <button
          type="button"
          className="site-nav__icon site-nav__toggle"
          aria-expanded={open}
          aria-controls="site-nav-panel"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpenAt(open ? null : path)}
        >
          {open ? <Close /> : <Menu />}
        </button>
      </div>
      <div id="site-nav-panel" className="site-nav__panel" data-open={open}>
        <ul>
          {[...LINKS, account].map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={current(l.href)}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
