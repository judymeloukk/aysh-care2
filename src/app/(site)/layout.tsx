import { SiteFooter } from "@/components/site/site-footer";

/** Public storefront pages: each page draws its own top slab (with the nav inside it), then the shared footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <SiteFooter />
    </>
  );
}
