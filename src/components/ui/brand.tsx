import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight } from "./icons";

/** Aysh Care mark: a capsule crossing a round tablet, drawn for this project. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <circle cx="11" cy="20" r="8" fill="currentColor" opacity="0.55" />
      <rect x="12.5" y="2.5" width="9" height="22" rx="4.5" transform="rotate(38 17 13.5)" fill="currentColor" />
    </svg>
  );
}

export function Logo({ href = "/", label = "Aysh Care" }: { href?: string; label?: string }) {
  return (
    <Link href={href} className="logo" aria-label={`${label}, home`}>
      <LogoMark />
      <span>{label}</span>
    </Link>
  );
}

type PillProps = {
  variant?: "dark" | "light" | "ghost";
  size?: "md" | "sm";
  arrow?: boolean;
  children: ReactNode;
  className?: string;
};

function pillClass({ variant = "dark", size = "md", className }: PillProps) {
  return ["pill", variant !== "dark" && `pill--${variant}`, size === "sm" && "pill--sm", className].filter(Boolean).join(" ");
}

/** Pill link with the round arrow badge (reference button style, used site-wide). */
export function PillLink({
  href,
  arrow = true,
  children,
  variant,
  size,
  className,
  ...rest
}: PillProps & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "className">) {
  return (
    <Link href={href} className={pillClass({ variant, size, className, children })} {...rest}>
      {children}
      {arrow && variant !== "ghost" && (
        <span className="pill__badge">
          <ArrowRight />
        </span>
      )}
    </Link>
  );
}

export function PillButton({ arrow = true, children, variant, size, className, ...rest }: PillProps & Omit<ComponentProps<"button">, "className">) {
  return (
    <button className={pillClass({ variant, size, className, children })} {...rest}>
      {children}
      {arrow && variant !== "ghost" && (
        <span className="pill__badge">
          <ArrowRight />
        </span>
      )}
    </button>
  );
}

export function Tag({ icon, children, tone }: { icon?: ReactNode; children: ReactNode; tone?: "sky" | "glass" }) {
  return (
    <span className={`tag${tone ? ` tag--${tone}` : ""}`}>
      {icon}
      {children}
    </span>
  );
}

/** A fact the team still has to supply. Shown on purpose so it cannot ship unnoticed (never invent facts). */
export function AddMe({ children }: { children: ReactNode }) {
  return <span className="add-me">[[ADD: {children}]]</span>;
}
