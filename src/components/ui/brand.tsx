import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight } from "./icons";
import { BrandMark } from "./brand-mark";

/** Aysh Care mark: the team logo's symbol (see brand-mark.tsx), decorative wherever it sits next to the name. */
export function LogoMark({ className }: { className?: string }) {
  return <BrandMark className={className} />;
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
