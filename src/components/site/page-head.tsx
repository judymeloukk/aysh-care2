import type { ReactNode } from "react";
import { SiteNav } from "./site-nav";

/** Ink top slab for inner pages: the floating nav, then the page title (same frame as the home hero). */
export function PageHead({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="slab slab--ink page-head">
      <SiteNav />
      <div className="wrap page-head__body">
        {eyebrow && <p className="page-head__eyebrow">{eyebrow}</p>}
        <h1 className="t-section">{title}</h1>
        {children}
      </div>
    </header>
  );
}

/** Light slab that holds a page's main content. */
export function PageBody({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <main id="main" className={`page-body wrap${narrow ? " page-body--narrow" : ""}`}>
      {children}
    </main>
  );
}
