import { SiteNav } from "@/components/site/site-nav";

/** Log-in, registration and password pages: compact ink header, one centred card. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="slab slab--ink page-head page-head--compact">
        <SiteNav />
      </header>
      <main id="main" className="auth wrap">
        {children}
      </main>
    </>
  );
}
