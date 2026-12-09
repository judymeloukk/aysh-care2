/** CartService — persistent cart per customer and the bill (UC-05, UC-13; FR-026..FR-033, BR-3, BR-4, BR-8, MOD-03). */
import { db, transaction, type Tx } from "../db";
import { NotFoundError, QuantityExceeded, ValidationError } from "../domain/errors";
import { bill as computeBill, fromPiastres, toPiastres, type Bill } from "../domain/rules";
import { productInclude, storeToday } from "../repositories/product.repository";
import { SettingsRepository } from "../repositories/settings.repository";
import { isSellable } from "./catalog.service";

export interface CartLine {
  productId: number;
  name: string;
  price: number; // piastres
  quantity: number;
  requiresPrescription: boolean;
  imageUrl: string | null;
  dosageForm: string | null;
  quantityInStock: number;
  lineTotal: number; // piastres
  problem: string | null;
}

export function parseQty(raw: unknown): number {
  const qty = Number(String(raw ?? "").trim());
  if (!Number.isInteger(qty) || qty < 1) throw new ValidationError({ quantity: "Enter a quantity of 1 or more." });
  return qty;
}

/** Why a cart line cannot be ordered right now, or null (FR-038). */
export function lineProblem(
  l: { isActive: boolean; expiryDate: Date | null; quantityInStock: number; quantity: number },
  maxQty: number,
  today = storeToday(),
): string | null {
  if (!l.isActive) return "This product is no longer sold. Remove it to continue.";
  if (l.expiryDate && l.expiryDate < today) return "This product has passed its expiry date and cannot be sold. Remove it to continue.";
  if (l.quantityInStock <= 0) return "Out of stock. Remove it to continue.";
  if (l.quantity > l.quantityInStock) return `Only ${l.quantityInStock} available. Lower the quantity to continue.`;
  if (l.quantity > maxQty) return `At most ${maxQty} units per product.`;
  return null;
}

export class CartService {
  constructor(private readonly tx: Tx = db()) {}

  private settings() {
    return new SettingsRepository(this.tx);
  }

  async maxQty(): Promise<number> {
    return this.settings().getInt("max_qty_per_product");
  }

  async cartId(userId: number): Promise<number> {
    const cart = await this.tx.cart.upsert({ where: { userId }, update: {}, create: { userId } });
    return cart.id;
  }

  async lines(userId: number): Promise<CartLine[]> {
    const maxQty = await this.maxQty();
    const cart = await this.tx.cart.findUnique({
      where: { userId },
      include: { items: { orderBy: { id: "asc" }, include: { product: { include: productInclude } } } },
    });
    return (cart?.items ?? []).map((ci) => {
      const p = ci.product;
      const price = toPiastres(p.price);
      const inv = p.inventory!;
      return {
        productId: p.id,
        name: p.name,
        price,
        quantity: ci.quantity,
        requiresPrescription: p.requiresPrescription,
        imageUrl: p.imageUrl,
        dosageForm: p.dosageForm,
        quantityInStock: inv.quantityInStock,
        lineTotal: price * ci.quantity,
        problem: lineProblem({ isActive: p.isActive, expiryDate: inv.expiryDate, quantityInStock: inv.quantityInStock, quantity: ci.quantity }, maxQty),
      };
    });
  }

  async bill(lines: CartLine[]): Promise<Bill> {
    const s = this.settings();
    return computeBill(lines.map((l) => [l.price, l.quantity]), await s.getPiastres("delivery_fee"), await s.getPiastres("free_delivery_threshold"));
  }

  private async check(productId: number, totalQty: number) {
    const p = await this.tx.product.findUnique({ where: { id: productId }, include: productInclude });
    if (!p || !isSellable(p)) throw new NotFoundError("Product");
    const maxQty = await this.maxQty();
    const stock = p.inventory!.quantityInStock;
    const allowed = Math.min(stock, maxQty);
    if (totalQty > allowed) throw new QuantityExceeded(allowed, stock < maxQty ? "in stock" : "per product per order");
    return p;
  }

  /** FR-026: adding a product already in the cart increases that line. */
  async addItem(userId: number, productId: number, rawQty: unknown) {
    const qty = parseQty(rawQty);
    return transaction(async ({ tx }) => {
      const svc = new CartService(tx);
      const cartId = await svc.cartId(userId);
      const existing = await tx.cartItem.findUnique({ where: { cartId_productId: { cartId, productId } } });
      await svc.check(productId, (existing?.quantity ?? 0) + qty);
      await tx.cartItem.upsert({
        where: { cartId_productId: { cartId, productId } },
        update: { quantity: { increment: qty } },
        create: { cartId, productId, quantity: qty },
      });
      await tx.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
    });
  }

  async setQuantity(userId: number, productId: number, rawQty: unknown) {
    const qty = parseQty(rawQty);
    await this.check(productId, qty);
    const cartId = await this.cartId(userId);
    const res = await this.tx.cartItem.updateMany({ where: { cartId, productId }, data: { quantity: qty } });
    if (res.count === 0) throw new NotFoundError("Cart line");
  }

  async remove(userId: number, productId: number) {
    const cartId = await this.cartId(userId);
    await this.tx.cartItem.deleteMany({ where: { cartId, productId } });
  }

  async count(userId: number): Promise<number> {
    const agg = await this.tx.cartItem.aggregate({ _sum: { quantity: true }, where: { cart: { userId } } });
    return agg._sum.quantity ?? 0;
  }

  /** Cart as returned by the API (FR-028, FR-031..FR-033). */
  async view(userId: number) {
    const lines = await this.lines(userId);
    const b = await this.bill(lines);
    const s = this.settings();
    return {
      lines: lines.map((l) => ({ ...l, price: fromPiastres(l.price), lineTotal: fromPiastres(l.lineTotal) })),
      bill: {
        subtotal: fromPiastres(b.subtotal),
        deliveryFee: fromPiastres(b.deliveryFee),
        total: fromPiastres(b.total),
        freeDelivery: b.freeDelivery,
        freeFrom: fromPiastres(await s.getPiastres("free_delivery_threshold")),
      },
      count: lines.reduce((n, l) => n + l.quantity, 0),
      containsRx: lines.some((l) => l.requiresPrescription),
      hasProblems: lines.some((l) => l.problem),
    };
  }
}
