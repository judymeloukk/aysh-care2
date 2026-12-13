"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Logo, PillLink } from "@/components/ui/brand";
import { Cart, Close, Menu, Search } from "@/components/ui/icons";
import { useCartCount, useSession } from "@/lib/session";

const LINKS = [
  { href: "/", label: "Home" },
  // The shop holds more than medicines (baby and mother care, skin patches...), so the link says "Shop"; the address
  // stays /medicine, which the rest of the app and the tests use.
  { href: "/medicine", label: "Shop" },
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

  // The open menu is moved to <body> (a portal; it only opens after a tap, so always in the browser), where no header
  // around it can clip it or paint over it (iPhone Safari did both: the panel ended at the bottom of the short top slab,
  // under the page's first card).
  // While it is open, the keyboard stays in it: focus starts on its close button, Tab cycles through it, and Escape or
  // the close button hand focus back to the menu button.
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeMenu = () => {
    setOpenAt(null);
    toggleRef.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    sheetRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenAt(null);
        toggleRef.current?.focus();
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      // Moved here rather than left to the browser, which may skip links on Tab (Safari's default).
      e.preventDefault();
      const items = [...sheetRef.current.querySelectorAll<HTMLElement>("a, button")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const current = (href: string) => {
    if (href.includes("#")) return undefined;
    const on = href === "/" ? path === "/" : path.startsWith(href);
    return on ? ("page" as const) : undefined;
  };

  const panel = (
    <div id="site-nav-panel" className="site-nav__panel" data-open={open}>
      <button type="button" className="site-nav__scrim" tabIndex={-1} aria-hidden="true" onClick={closeMenu} />
      <div ref={sheetRef} className="site-nav__sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="site-nav__sheet-head">
          <Logo />
          <button type="button" className="site-nav__icon" aria-label="Close menu" onClick={closeMenu}>
            <Close />
          </button>
        </div>
        <ul>
          {[...LINKS, account].map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={current(l.href)} onClick={() => setOpenAt(null)}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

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
        <Link href="/medicine?focus=search" className="site-nav__icon" aria-label="Search products">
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
          ref={toggleRef}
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
      {open ? createPortal(panel, document.body) : panel}
    </nav>
  );
}
