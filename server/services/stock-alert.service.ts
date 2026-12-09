/**
 * Observer pattern for stock levels (class diagram V3: InventoryService -> IStockObserver <- StockAlertService).
 *
 * InventoryService notifies every registered observer after each stock change. StockAlertService keeps at most
 * one open low-stock alert per product (FR-072), e-mails the admin when it opens one (FR-080), publishes a
 * realtime event for the staff dashboard, and resolves the alert when stock rises above the reorder level (FR-070).
 */
import type { Uow } from "../db";
import { config } from "../config";
import { events } from "../events";
import { sendEmail } from "./notification.service";

export interface IStockObserver {
  onStockChanged(uow: Uow, productId: number): Promise<void>;
}

export class StockAlertService implements IStockObserver {
  async onStockChanged({ tx, afterCommit }: Uow, productId: number): Promise<void> {
    const product = await tx.product.findUnique({
      where: { id: productId },
      include: { inventory: true, alerts: { where: { isResolved: false } } },
    });
    if (!product?.inventory) return;
    const { quantityInStock: qty, reorderLevel: level } = product.inventory;
    const open = product.alerts[0];
    if (qty <= level && !open) {
      await tx.stockAlert.create({ data: { productId, qtyAtAlert: qty } });
      afterCommit(() => {
        events.emit("stock.low", { productId, name: product.name, qty, level });
        return sendEmail("low_stock", config.adminEmail, `Low stock: ${product.name}`, { name: product.name, qty, level });
      });
    } else if (qty > level && open) {
      await tx.stockAlert.update({ where: { id: open.id }, data: { isResolved: true, resolvedAt: new Date() } });
    }
  }
}

export const defaultObservers = (): IStockObserver[] => [new StockAlertService()];

export async function checkLowStock(uow: Uow, productId: number): Promise<void> {
  for (const o of defaultObservers()) await o.onStockChanged(uow, productId);
}
