import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/site/page-head";
import { ProductCard } from "@/components/shop/product-card";
import { Search } from "@/components/ui/icons";
import { serverGet } from "@/lib/server-api";
import { plural } from "@/lib/format";
import type { Category, ProductSearch } from "@/lib/types";

export const metadata: Metadata = { title: "Medicine" };
export const dynamic = "force-dynamic";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const KEYS = ["q", "category", "inStock", "rx", "minPrice", "maxPrice", "sort"] as const;

/** Catalogue: keyword search, filters, sorting and server-side pagination (UC-03, UC-04; FR-018..FR-025). */
export default async function MedicinePage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const f = Object.fromEntries(KEYS.map((k) => [k, one(sp[k])])) as Record<(typeof KEYS)[number], string>;
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const query = new URLSearchParams();
  KEYS.forEach((k) => f[k] && query.set(k, f[k]));
  const href = (p: number) => {
    const q = new URLSearchParams(query);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/medicine?${s}` : "/medicine";
  };
  query.set("page", String(page));
  const [result, cats] = await Promise.all([serverGet<ProductSearch>(`/products?${query}`), serverGet<{ items: Category[] }>("/categories")]);
  const active = cats.items.find((c) => String(c.id) === f.category);

  return (
    <>
      <PageHead eyebrow="Medicine" title={active ? active.name : f.q ? `Results for “${f.q}”` : "All medicines"}>
        <form action="/medicine" method="get" className="searchbar" role="search">
          {f.category && <input type="hidden" name="category" value={f.category} />}
          <label htmlFor="shop-q" className="visually-hidden">
            Search medicines
          </label>
          <Search />
          <input id="shop-q" name="q" type="search" defaultValue={f.q} placeholder="Search by name, brand or use" maxLength={100} autoFocus={one(sp.focus) === "search"} />
          <button type="submit" className="btn-solid btn-solid--light">
            Search
          </button>
        </form>
      </PageHead>
      <PageBody>
        <div className="shop">
          <aside className="shop__filters" aria-label="Filters">
            <form action="/medicine" method="get" className="filters">
              {f.q && <input type="hidden" name="q" value={f.q} />}
              <fieldset>
                <legend>Category</legend>
                <label className="choice">
                  <input type="radio" name="category" value="" defaultChecked={!f.category} /> All categories
                </label>
                {cats.items.map((c) => (
                  <label key={c.id} className="choice">
                    <input type="radio" name="category" value={c.id} defaultChecked={String(c.id) === f.category} /> {c.name}
                    <span className="choice__count">{c.productCount}</span>
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Availability</legend>
                <label className="choice">
                  <input type="checkbox" name="inStock" value="1" defaultChecked={f.inStock === "1"} /> In stock only
                </label>
              </fieldset>
              <fieldset>
                <legend>Prescription</legend>
                <label className="choice">
                  <input type="radio" name="rx" value="" defaultChecked={!f.rx} /> Any
                </label>
                <label className="choice">
                  <input type="radio" name="rx" value="0" defaultChecked={f.rx === "0"} /> No prescription needed
                </label>
                <label className="choice">
                  <input type="radio" name="rx" value="1" defaultChecked={f.rx === "1"} /> Prescription only
                </label>
              </fieldset>
              <fieldset>
                <legend>Price (EGP)</legend>
                <div className="filters__price">
                  <label>
                    <span className="visually-hidden">Minimum price</span>
                    <input type="number" name="minPrice" min="0" step="1" placeholder="Min" defaultValue={f.minPrice} />
                  </label>
                  <span aria-hidden="true">–</span>
                  <label>
                    <span className="visually-hidden">Maximum price</span>
                    <input type="number" name="maxPrice" min="0" step="1" placeholder="Max" defaultValue={f.maxPrice} />
                  </label>
                </div>
              </fieldset>
              <fieldset>
                <legend>
                  <label htmlFor="sort">Sort by</label>
                </legend>
                <select id="sort" name="sort" defaultValue={f.sort || "name"} className="field__control">
                  <option value="name">Name (A–Z)</option>
                  <option value="price_asc">Price, low to high</option>
                  <option value="price_desc">Price, high to low</option>
                  <option value="newest">Newest</option>
                </select>
              </fieldset>
              <div className="filters__actions">
                <button type="submit" className="btn-solid btn-solid--dark">
                  Apply filters
                </button>
                <Link href="/medicine" className="link-quiet">
                  Clear all
                </Link>
              </div>
            </form>
          </aside>

          <section className="shop__results" aria-labelledby="results-count">
            <p id="results-count" className="shop__count" aria-live="polite">
              {plural(result.total, "medicine")}
              {result.totalPages > 1 && ` · page ${result.page} of ${result.totalPages}`}
            </p>
            {result.items.length ? (
              <div className="pgrid">
                {result.items.map((p) => (
                  <ProductCard key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <div className="empty">
                <h2 className="t-card">No medicines match your search.</h2>
                <p>Check the spelling, remove a filter, or browse a category:</p>
                <ul className="chips">
                  {result.suggestions.map((c) => (
                    <li key={c.id}>
                      <Link href={`/medicine?category=${c.id}`} className="chip">
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {result.totalPages > 1 && (
              <nav className="pager" aria-label="Pages">
                {result.page > 1 ? (
                  <Link className="pager__btn" href={href(result.page - 1)}>
                    Previous
                  </Link>
                ) : (
                  <span className="pager__btn is-disabled" aria-disabled="true">Previous</span>
                )}
                <span className="pager__info">
                  Page {result.page} of {result.totalPages}
                </span>
                {result.page < result.totalPages ? (
                  <Link className="pager__btn" href={href(result.page + 1)}>
                    Next
                  </Link>
                ) : (
                  <span className="pager__btn is-disabled" aria-disabled="true">Next</span>
                )}
              </nav>
            )}
          </section>
        </div>
      </PageBody>
    </>
  );
}
