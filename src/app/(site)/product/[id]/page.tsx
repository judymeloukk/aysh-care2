import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBody } from "@/components/site/page-head";
import { SiteNav } from "@/components/site/site-nav";
import { AddToCart } from "@/components/shop/add-to-cart";
import { ProductImage } from "@/components/shop/product-card";
import { SKIN_CARE_LINE } from "@/components/skin-care/models";
import { File, ShieldCheck, Truck } from "@/components/ui/icons";
import { serverGet, serverTry } from "@/lib/server-api";
import { egp } from "@/lib/format";
import type { Alternative, Product, StoreInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await serverTry<Product>(`/products/${Number((await params).id) || 0}`);
  return { title: p ? p.name : "Medicine not found" };
}

/** Product details (UC-04, FR-020). Hidden, expired or unknown products answer 404 (FR-021). */
export default async function ProductPage({ params }: Props) {
  const id = Number((await params).id) || 0;
  const [p, store] = await Promise.all([serverTry<Product>(`/products/${id}`), serverGet<StoreInfo>("/store")]);
  if (!p) notFound();
  const max = Math.min(store.delivery.maxQtyPerProduct, 10);
  const skinCare = p.category.name === SKIN_CARE_LINE;
  // Out of stock: offer the same medicine (same active ingredients and strength) that is in stock.
  const alternatives = p.inStock ? [] : ((await serverTry<{ items: Alternative[] }>(`/products/${p.id}/alternatives`))?.items ?? []);

  return (
    <>
      <header className="slab slab--ink page-head page-head--compact">
        <SiteNav />
      </header>
      <PageBody>
        <nav aria-label="Breadcrumb" className="crumbs">
          {skinCare ? (
            <Link href="/skin-care">Skin Care</Link>
          ) : (
            <>
              <Link href="/medicine">Shop</Link>
              <span aria-hidden="true">/</span>
              <Link href={`/medicine?category=${p.category.id}`}>{p.category.name}</Link>
            </>
          )}
          <span aria-hidden="true">/</span>
          <span aria-current="page">{p.name}</span>
        </nav>
        <article className="pdp">
          <div className="pdp__media">
            <ProductImage src={p.imageUrl} alt={`${p.name}${p.dosageForm ? `, ${p.dosageForm}` : ""}`} sizes="(max-width: 991.98px) 92vw, 560px" />
            {p.requiresPrescription && <span className="pcard__rx">Prescription</span>}
          </div>
          <div className="pdp__info">
            <p className="pcard__cat">{p.category.name}</p>
            <h1 className="t-section">{p.name}</h1>
            <p className="pdp__meta">{[p.dosageForm, p.manufacturer].filter(Boolean).join(" · ")}</p>
            {p.activeIngredients.length > 0 && (
              <p className="t-caption t-muted">
                Active {p.activeIngredients.length > 1 ? "ingredients" : "ingredient"}: {p.activeIngredients.join(", ")}
                {p.strength && ` (${p.strength})`}
              </p>
            )}
            <div className="pdp__price">
              <span>{egp(p.price)}</span>
              <span className={`avail avail--${p.availability.level}`}>{p.availability.label}</span>
            </div>
            {p.description && <p className="pdp__desc">{p.description}</p>}
            <AddToCart productId={p.id} name={p.name} disabled={!p.inStock} max={max} withQty returnTo={`/product/${p.id}`} />
            {alternatives.length > 0 && (
              <aside className="alt-box" aria-labelledby="alt-h">
                <h2 id="alt-h" className="t-card">
                  The same medicine is in stock
                </h2>
                <p className="t-caption t-muted">Same active {p.activeIngredients.length > 1 ? "ingredients" : "ingredient"} and strength, from another maker.</p>
                <ul className="alt-box__list">
                  {alternatives.map((a) => (
                    <li key={a.id}>
                      <Link href={`/product/${a.id}`}>{a.name}</Link>
                      {a.manufacturer && <span className="t-muted"> · {a.manufacturer}</span>} · {egp(a.price)}
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            <ul className="pdp__facts">
              {p.requiresPrescription ? (
                <li>
                  <File /> Prescription-only. Upload your prescription at checkout; we check it before the order is confirmed.
                </li>
              ) : (
                <li>
                  <ShieldCheck /> No prescription needed.
                </li>
              )}
              <li>
                <Truck /> Delivery {egp(store.delivery.fee)}, free from {egp(store.delivery.freeFrom)}. Up to {max} units per order.
              </li>
            </ul>
            <p className="t-caption t-muted">Read the leaflet and ask a pharmacist or doctor if you are unsure whether this medicine suits you.</p>
          </div>
        </article>
      </PageBody>
    </>
  );
}
