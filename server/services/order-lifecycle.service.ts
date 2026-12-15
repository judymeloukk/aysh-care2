/**
 * OrderLifecycle — what happens to an order after placement (SM-01): prescription review, staff status changes,
 * cancellation. FR-046, FR-047, FR-054..FR-060, FR-063, FR-079, BR-1, BR-2, BR-6, BR-7, NFR-004, NFR-007.
 *
 * Every change: one transaction, a status-history row with user, time and note, stock restored where needed,
 * card refunds through IPaymentGateway, and the customer e-mail + realtime event after commit.
 */
import { transaction, type Uow } from "../db";
import { InvalidTransition, NotFoundError, ValidationError } from "../domain/errors";
import { allowedNext, canCancel } from "../domain/rules";
import { paymentGateway } from "../adapters/payment-gateway";
import type { Order, User } from "../generated/prisma/client";
import type { OrderStatus } from "../generated/prisma/enums";
import { events } from "../events";
import { InventoryService } from "./inventory.service";
import { sendEmail } from "./notification.service";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Pending",
  AWAITING_RX: "Awaiting prescription check",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

type OrderWithUser = Order & { user: User };

export class OrderLifecycle {
  private async order(uow: Uow, orderId: number): Promise<OrderWithUser> {
    const o = await uow.tx.order.findUnique({ where: { id: orderId }, include: { user: true } });
    if (!o) throw new NotFoundError("Order");
    return o;
  }

  /** `by` is the staff member, or null when the AI prescription check made the change. */
  private async setStatus(uow: Uow, order: OrderWithUser, status: OrderStatus, by: number | null, note: string | null, reason?: string) {
    // Conditional update: if someone changed the order first, nothing happens and we say so.
    const res = await uow.tx.order.updateMany({ where: { id: order.id, status: order.status }, data: { status } });
    if (res.count !== 1) throw new InvalidTransition("The order was changed by someone else. Reload the page.");
    await uow.tx.orderStatusHistory.create({ data: { orderId: order.id, status, changedBy: by, note } }); // FR-060
    uow.afterCommit(() => {
      events.emit("order.status", { orderId: order.id, userId: order.userId, orderNumber: order.orderNumber, status, note });
      return sendEmail("status_changed", order.user.email, `Order ${order.orderNumber} is now ${STATUS_LABEL[status].toLowerCase()}`, {
        name: order.user.fullName,
        number: order.orderNumber,
        label: STATUS_LABEL[status],
        reason,
        orderId: order.id,
      }); // FR-079
    });
  }

  /** CANCELLED + restore stock + refund a card payment, inside the caller's transaction (FR-047, FR-063, FR-071). */
  private async cancel(uow: Uow, order: OrderWithUser, by: number | null, note: string, reasonForEmail?: string) {
    const items = await uow.tx.orderItem.findMany({ where: { orderId: order.id } });
    await new InventoryService().restoreStock(uow, items.map((i) => [i.productId, i.quantity]), by, `Order ${order.orderNumber} cancelled`);
    const pay = await uow.tx.payment.findUnique({ where: { orderId: order.id } });
    if (pay && pay.method === "CARD" && pay.status === "PAID") {
      if (!(await paymentGateway().refund(pay.transactionRef ?? "", Math.round(Number(pay.amount) * 100)))) {
        throw new InvalidTransition("The payment gateway did not accept the refund. Nothing was changed; try again.");
      }
      await uow.tx.payment.update({ where: { id: pay.id }, data: { status: "REFUNDED" } });
    }
    await this.setStatus(uow, order, "CANCELLED", by, note, reasonForEmail);
  }

  // ---- prescription review (UC-11) ----------------------------------------------------------------------
  private async pendingRx(uow: Uow, orderId: number) {
    const order = await this.order(uow, orderId);
    const rx = await uow.tx.prescription.findUnique({ where: { orderId } });
    if (!rx || rx.status !== "PENDING" || order.status !== "AWAITING_RX") {
      throw new InvalidTransition("This prescription has already been reviewed or the order is no longer waiting.");
    }
    return { order, rx };
  }

  /** staffId null = decided by the AI prescription check (prescription-ai.service.ts). */
  approvePrescription(orderId: number, staffId: number | null, note = "Prescription approved") {
    return transaction(async (uow) => {
      const { order, rx } = await this.pendingRx(uow, orderId);
      await uow.tx.prescription.update({ where: { id: rx.id }, data: { status: "APPROVED", reviewedBy: staffId, reviewedAt: new Date() } });
      await this.setStatus(uow, order, "CONFIRMED", staffId, note); // FR-054: the only way out of AWAITING_RX
    });
  }

  rejectPrescription(orderId: number, staffId: number | null, rawReason: unknown, notePrefix = "Prescription rejected") {
    const reason = String(rawReason ?? "").trim();
    if (!reason) throw new ValidationError({ reason: "Write the reason for the rejection. The customer will see it." }); // BR-6
    return transaction(async (uow) => {
      const { order, rx } = await this.pendingRx(uow, orderId);
      await uow.tx.prescription.update({
        where: { id: rx.id },
        data: { status: "REJECTED", reviewedBy: staffId, reviewedAt: new Date(), reviewNote: reason.slice(0, 255) },
      });
      await this.cancel(uow, order, staffId, `${notePrefix}: ${reason.slice(0, 200)}`, reason); // FR-055
    });
  }

  // ---- staff processing (UC-10) ---------------------------------------------------------------------------
  advance(orderId: number, staffId: number, target: OrderStatus, rawNote?: unknown) {
    return transaction(async (uow) => {
      const order = await this.order(uow, orderId);
      if (order.status === "AWAITING_RX") {
        throw new InvalidTransition("This order waits for prescription review. Approve or reject the prescription instead."); // FR-056, NFR-004
      }
      const expected = allowedNext(order.status);
      if (!expected || target !== expected) {
        throw new InvalidTransition(
          `An order that is ${STATUS_LABEL[order.status].toLowerCase()} can only move to ${expected ? STATUS_LABEL[expected].toLowerCase() : "no other status"}.`,
        ); // FR-059
      }
      if (target === "DELIVERED" && order.paymentMethod === "CASH_ON_DELIVERY") {
        await uow.tx.payment.create({
          data: { orderId, amount: order.totalAmount, method: "CASH_ON_DELIVERY", status: "PAID", paidAt: new Date() },
        }); // FR-046
      }
      const note = String(rawNote ?? "").trim().slice(0, 255) || null;
      await this.setStatus(uow, order, target, staffId, note);
    });
  }

  staffCancel(orderId: number, staffId: number, rawReason: unknown) {
    const reason = String(rawReason ?? "").trim();
    if (!reason) throw new ValidationError({ reason: "Write the reason for cancelling. The customer will see it." }); // NFR-007
    return transaction(async (uow) => {
      const order = await this.order(uow, orderId);
      if (!canCancel(order.status)) throw new InvalidTransition("Orders that are shipped, delivered or already cancelled cannot be cancelled.");
      await this.cancel(uow, order, staffId, `Cancelled by pharmacy: ${reason.slice(0, 200)}`, reason);
    });
  }

  // ---- customer cancellation (UC-16) --------------------------------------------------------------------
  customerCancel(orderId: number, userId: number, rawReason?: unknown) {
    return transaction(async (uow) => {
      const order = await this.order(uow, orderId);
      if (order.userId !== userId) throw new NotFoundError("Order"); // NFR-013
      if (!canCancel(order.status)) throw new InvalidTransition("This order has already shipped and can no longer be cancelled."); // BR-2
      const note = String(rawReason ?? "").trim().slice(0, 255) || "Cancelled by customer";
      await this.cancel(uow, order, userId, note);
    });
  }
}
