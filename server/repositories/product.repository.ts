/**
 * ProductRepository — products with their inventory row and category (Repository pattern, MOD-02/MOD-07).
 * FR-021 / FR-073 / NFR-005: guests and customers only ever see active, non-expired products.
 */
import type { Tx } from "../db";
import type { Prisma } from "../generated/prisma/client";

export const productInclude = { category: true, inventory: true } satisfies Prisma.ProductInclude;
export type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

/** Start of today in the store's time zone, as a UTC date for DATE comparisons. */
export function storeToday(now = new Date()): Date {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(now); // YYYY-MM-DD
  return new Date(`${iso}T00:00:00.000Z`);
}

export const sellableWhere = (today: Date): Prisma.ProductWhereInput => ({
  isActive: true,
  inventory: { OR: [{ expiryDate: null }, { expiryDate: { gte: today } }] },
});

/**
 * The skin care line is sold from its own /skin-care page (same cart, checkout and stock rules), so it is kept out of
 * the medicine catalogue: its search, category filters, "featured" list and the home page medicine counts.
 */
export const SKIN_CARE_LINE = "Skin Care Collection";
export const notSkinCareLine: Prisma.ProductWhereInput = { category: { name: { not: SKIN_CARE_LINE } } };

/** Shown as the very first card of the medicine catalogue in the default A to Z order (team request, 2026-12-10). */
export const PINNED_FIRST = "Star Pimple Patches";

export interface SearchFilters {
  keyword?: string;
  categoryId?: number;
  inStockOnly?: boolean;
  rxOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort?: "name" | "price_asc" | "price_desc" | "newest";
  page: number;
  pageSize: number;
}

export class ProductRepository {
  constructor(private readonly db: Tx) {}

  /** Medicine categories for the shop; `includeSkinCareLine` adds the skin care line (admin screens). */
  categories({ includeSkinCareLine = false } = {}) {
    return this.db.category.findMany({
      where: includeSkinCareLine ? undefined : { name: { not: SKIN_CARE_LINE } },
      orderBy: { name: "asc" },
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    });
  }

  category(id: number) {
    return this.db.category.findUnique({ where: { id } });
  }

  /** Server-side paginated, multi-criteria search over sellable products (FR-023, FR-024). */
  async searchSellable(f: SearchFilters, today: Date) {
    const and: Prisma.ProductWhereInput[] = [sellableWhere(today), notSkinCareLine];
    const kw = f.keyword?.trim().slice(0, 100);
    if (kw) {
      and.push({
        OR: [
          { name: { contains: kw, mode: "insensitive" } },
          { manufacturer: { contains: kw, mode: "insensitive" } },
          { category: { name: { contains: kw, mode: "insensitive" } } },
        ],
      });
    }
    if (f.categoryId) and.push({ categoryId: f.categoryId });
    if (f.inStockOnly) and.push({ inventory: { quantityInStock: { gt: 0 } } });
    if (f.rxOnly !== undefined) and.push({ requiresPrescription: f.rxOnly });
    if (f.minPrice !== undefined) and.push({ price: { gte: f.minPrice } });
    if (f.maxPrice !== undefined) and.push({ price: { lte: f.maxPrice } });
    const where: Prisma.ProductWhereInput = { AND: and };
    const byName = f.sort !== "price_asc" && f.sort !== "price_desc" && f.sort !== "newest";
    const orderBy: Prisma.ProductOrderByWithRelationInput =
      f.sort === "price_asc" ? { price: "asc" } : f.sort === "price_desc" ? { price: "desc" } : f.sort === "newest" ? { id: "desc" } : { name: "asc" };
    const skip = (f.page - 1) * f.pageSize;
    // A to Z: PINNED_FIRST (when it matches the filters) opens page 1, then the others in name order.
    const pinned = byName ? await this.db.product.findFirst({ where: { AND: [where, { name: PINNED_FIRST }] }, include: productInclude }) : null;
    const rest: Prisma.ProductWhereInput = pinned ? { AND: [where, { id: { not: pinned.id } }] } : where;
    const lead = pinned && skip === 0 ? 1 : 0; // page 1 gives its first slot to the pinned product
    const [restTotal, items] = await Promise.all([
      this.db.product.count({ where: rest }),
      this.db.product.findMany({ where: rest, orderBy, include: productInclude, skip: pinned ? Math.max(0, skip - 1) : skip, take: f.pageSize - lead }),
    ]);
    if (lead) items.unshift(pinned!);
    return { total: restTotal + (pinned ? 1 : 0), items };
  }

  /** Newest sellable, in-stock products (storefront "featured"). */
  featured(today: Date, limit: number) {
    return this.db.product.findMany({
      where: { AND: [sellableWhere(today), notSkinCareLine, { inventory: { quantityInStock: { gt: 0 } } }] },
      orderBy: { id: "desc" },
      take: limit,
      include: productInclude,
    });
  }

  /** The skin care line in catalogue order, for the /skin-care page. Out-of-stock items stay visible (shown as such). */
  skinCareLine(today: Date) {
    return this.db.product.findMany({
      where: { AND: [sellableWhere(today), { category: { name: SKIN_CARE_LINE } }] },
      orderBy: { id: "asc" },
      include: productInclude,
    });
  }

  findSellable(id: number, today: Date) {
    return this.db.product.findFirst({ where: { AND: [{ id }, sellableWhere(today)] }, include: productInclude });
  }

  /** Any product, including inactive or expired ones (staff views, order history). */
  findById(id: number) {
    return this.db.product.findUnique({ where: { id }, include: productInclude });
  }
}
