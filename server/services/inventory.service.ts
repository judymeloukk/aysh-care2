/**
 * InventoryService — every stock change goes through here (FR-069..FR-071, FR-074, NFR-027).
 * reduceStock / restoreStock run inside the caller's unit of work (checkout, cancellation, prescription
 * rejection), so stock and order changes commit or roll back together.
 */
import { db, transaction, type Uow } from "../db";
import { InsufficientStock, NotFoundError, ValidationError } from "../domain/errors";
import { recordAudit } from "./audit.service";
import { defaultObservers, type IStockObserver } from "./stock-alert.service";

export class InventoryService {
  constructor(private readonly observers: IStockObserver[] = defaultObservers()) {}

  private async changed(uow: Uow, productId: number, before: number, after: number, action: string, userId: number | null, note?: string) {
    await recordAudit(uow.tx, userId, "INVENTORY", productId, action, { quantity_in_stock: before }, {
      quantity_in_stock: after,
      ...(note ? { note } : {}),
    });
    for (const o of this.observers) await o.onStockChanged(uow, productId);
  }

  /** items: [productId, quantity]. Throws InsufficientStock; the caller's transaction rolls back. */
  async reduceStock(uow: Uow, items: Array<[number, number]>, userId: number | null, note?: string): Promise<void> {
    for (const [productId, qty] of items) {
      // Conditional decrement: stock can never go below zero, even with concurrent orders (NFR-027).
      const rows = await uow.tx.$queryRaw<Array<{ quantity_in_stock: number; name: string }>>`
        UPDATE inventory i SET quantity_in_stock = i.quantity_in_stock - ${qty}, updated_at = now()
        FROM products p
        WHERE i.product_id = ${productId} AND p.product_id = i.product_id AND i.quantity_in_stock >= ${qty}
        RETURNING i.quantity_in_stock, p.name`;
      if (rows.length !== 1) {
        const inv = await uow.tx.inventory.findUnique({ where: { productId }, include: { product: true } });
        throw new InsufficientStock(productId, qty, inv?.quantityInStock ?? 0, inv?.product.name ?? "");
      }
      const after = rows[0].quantity_in_stock;
      await this.changed(uow, productId, after + qty, after, "STOCK_OUT", userId, note);
    }
  }

  async restoreStock(uow: Uow, items: Array<[number, number]>, userId: number | null, note?: string): Promise<void> {
    for (const [productId, qty] of items) {
      const inv = await uow.tx.inventory.update({
        where: { productId },
        data: { quantityInStock: { increment: qty }, updatedAt: new Date() },
      });
      await this.changed(uow, productId, inv.quantityInStock - qty, inv.quantityInStock, "STOCK_RETURN", userId, note);
    }
  }

  /** FR-070: positive received quantity only. Returns the new stock level. */
  async restock(productId: number, rawQty: unknown, staffId: number): Promise<number> {
    const qty = Number(String(rawQty ?? "").trim());
    if (!Number.isInteger(qty) || qty <= 0 || qty > 100_000) {
      throw new ValidationError({ quantity: "Enter the received quantity as a positive whole number." });
    }
    return transaction(async (uow) => {
      const exists = await uow.tx.inventory.findUnique({ where: { productId } });
      if (!exists) throw new NotFoundError("Product");
      const inv = await uow.tx.inventory.update({
        where: { productId },
        data: { quantityInStock: { increment: qty }, updatedAt: new Date() },
      });
      await this.changed(uow, productId, inv.quantityInStock - qty, inv.quantityInStock, "RESTOCK", staffId);
      return inv.quantityInStock;
    });
  }

  /** FR-069: every product with stock, reorder level, expiry and open alert; low-stock rows first. Paginated. */
  async overview(opts: { page: number; pageSize: number; keyword?: string; lowOnly?: boolean }) {
    const kw = opts.keyword?.trim();
    const rows = await db().product.findMany({
      where: kw ? { name: { contains: kw, mode: "insensitive" } } : {},
      include: { inventory: true, category: true, alerts: { where: { isResolved: false } } },
      orderBy: { name: "asc" },
    });
    const mapped = rows
      .filter((p) => p.inventory)
      .map((p) => ({
        productId: p.id,
        name: p.name,
        category: p.category.name,
        isActive: p.isActive,
        requiresPrescription: p.requiresPrescription,
        quantityInStock: p.inventory!.quantityInStock,
        reorderLevel: p.inventory!.reorderLevel,
        expiryDate: p.inventory!.expiryDate,
        low: p.inventory!.quantityInStock <= p.inventory!.reorderLevel,
        openAlertSince: p.alerts[0]?.createdAt ?? null,
      }))
      .filter((r) => !opts.lowOnly || r.low)
      .sort((a, b) => Number(b.low) - Number(a.low) || a.name.localeCompare(b.name));
    const start = (opts.page - 1) * opts.pageSize;
    return { total: mapped.length, items: mapped.slice(start, start + opts.pageSize) };
  }
}
