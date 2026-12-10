import Image from "next/image";
import Link from "next/link";
import { egp } from "@/lib/format";
import type { Product } from "@/lib/types";
import { AddToCart } from "./add-to-cart";

/** Default rendered width of a catalogue card picture; pages that show it larger pass their own `sizes`. */
const CARD_SIZES = "(max-width: 575.98px) 92vw, (max-width: 991.98px) 45vw, 360px";

export function ProductImage({ src, alt, className, sizes = CARD_SIZES }: { src: string | null; alt: string; className?: string; sizes?: string }) {
  const url = src || "/images/catalog/form-tablet.jpg";
  // Seeded pack shots live in /public (960x720 WebP): let Next.js serve them resized as AVIF/WebP.
  if (url.startsWith("/")) return <Image src={url} alt={alt} className={className} width={960} height={720} sizes={sizes} />;
  // Pictures uploaded by staff come from Cloudinary, which already serves optimised files, so a plain lazy <img> is used.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />;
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
