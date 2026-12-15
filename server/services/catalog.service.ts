/** CatalogService — what guests and customers may see (UC-03, UC-04; FR-018..FR-025, MOD-02). */
import { db } from "../db";
import { availability, fromPiastres } from "../domain/rules";
import { notSkinCareLine, ProductRepository, SKIN_CARE_LINE, storeToday, type ProductRow, type SearchFilters } from "../repositories/product.repository";
import { SettingsRepository } from "../repositories/settings.repository";

export function isSellable(p: ProductRow, today = storeToday()): boolean {
  const inv = p.inventory;
  if (!inv || !p.isActive) return false;
  return (!inv.expiryDate || inv.expiryDate >= today) && inv.quantityInStock > 0;
}

/** Public product view (FR-019, FR-020): no cost data, no audit fields. */
export function toProductDto(p: ProductRow) {
  const qty = p.inventory?.quantityInStock ?? 0;
  const level = p.inventory?.reorderLevel ?? 0;
  return {
    id: p.id,
    name: p.name,
    manufacturer: p.manufacturer,
    description: p.description,
    dosageForm: p.dosageForm,
    activeIngredients: p.activeIngredients,
    strength: p.strength,
    price: p.price.toFixed(2),
    requiresPrescription: p.requiresPrescription,
    imageUrl: p.imageUrl,
    category: { id: p.category.id, name: p.category.name },
    availability: availability(qty, level),
    inStock: qty > 0,
  };
}
export type ProductDto = ReturnType<typeof toProductDto>;

export class CatalogService {
  private products = new ProductRepository(db());

  async categories({ includeSkinCareLine = false } = {}) {
    const rows = await this.products.categories({ includeSkinCareLine });
    return rows.map((c) => ({ id: c.id, name: c.name, description: c.description, imageUrl: c.imageUrl, productCount: c._count.products }));
  }

  async category(id: number) {
    return this.products.category(id);
  }

  async deliveryTerms() {
    const s = new SettingsRepository(db());
    return {
      fee: fromPiastres(await s.getPiastres("delivery_fee")),
      freeFrom: fromPiastres(await s.getPiastres("free_delivery_threshold")),
      maxQtyPerProduct: await s.getInt("max_qty_per_product"),
    };
  }

  async search(filters: SearchFilters) {
    const { total, items } = await this.products.searchSellable(filters, storeToday());
    return {
      items: items.map(toProductDto),
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    };
  }

  async featured(limit = 8) {
    return (await this.products.featured(storeToday(), limit)).map(toProductDto);
  }

  /** The skin care line shown on /skin-care (kept out of the medicine catalogue). */
  async skinCare() {
    return (await this.products.skinCareLine(storeToday())).map(toProductDto);
  }

  async product(id: number) {
    const p = await this.products.findSellable(id, storeToday());
    return p ? toProductDto(p) : null;
  }

  /** Storefront figures for the hero stats ("N medicines across M categories") — real counts, never invented. */
  async stats() {
    const today = storeToday();
    const [products, categories] = await Promise.all([
      db().product.count({ where: { isActive: true, inventory: { OR: [{ expiryDate: null }, { expiryDate: { gte: today } }] }, ...notSkinCareLine } }),
      db().category.count({ where: { name: { not: SKIN_CARE_LINE } } }),
    ]);
    return { products, categories };
  }
}
