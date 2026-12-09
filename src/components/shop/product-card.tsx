import Link from "next/link";
import { egp } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AddToCart } from "./add-to-cart";

export function ProductImage({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  // Product pictures may come from the seed (local) or from Cloudinary uploads, so a plain lazy <img> is used.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src || "/images/catalog/form-tablet.jpg"} alt={alt} className={className} loading="lazy" decoding="async" />;
}

/** Catalogue card (FR-019): name, form, price, availability, Rx flag, add to cart. */
export function ProductCard({ p }: { p: Product }) {
  return (
    <article className="pcard">
      <Link href={`/product/${p.id}`} className="pcard__media" tabIndex={-1} aria-hidden="true">
        <ProductImage src={p.imageUrl} alt="" />
        {p.requiresPrescription && <span className="pcard__rx">Prescription</span>}
      </Link>
      <div className="pcard__body">
        <p className="pcard__cat">{p.category.name}</p>
        <h2 className="pcard__name">
          <Link href={`/product/${p.id}`}>{p.name}</Link>
        </h2>
        <p className="pcard__meta">
          {[p.dosageForm, p.manufacturer].filter(Boolean).join(" · ")}
        </p>
        <div className="pcard__foot">
          <span className="pcard__price">{egp(p.price)}</span>
          <span className={`avail avail--${p.availability.level}`}>{p.availability.label}</span>
        </div>
        <AddToCart productId={p.id} name={p.name} disabled={!p.inStock} returnTo={`/product/${p.id}`} />
      </div>
    </article>
  );
}
