/**
 * OrderService — placing orders (UC-06; FR-034..FR-046, FR-078, BR-7, BR-9, NFR-006, MOD-04/MOD-05).
 *
 * 1. re-check every cart line (FR-038) and the prescription upload (FR-039) before anything is charged;
 * 2. authorise a card payment (BR-9: before the order exists, a decline creates nothing — FR-045);
 * 3. in ONE transaction: re-check lines and total, create order + items, reduce stock, record the card payment,
 *    record the prescription, add the first status-history entry and empty the cart (FR-040, NFR-006);
 * 4. if step 3 fails after a card was authorised, the authorisation is reversed through the gateway;
 * 5. the confirmation e-mail and realtime events go out only after commit (FR-078, NFR-026).
 */
import { randomBytes } from "node:crypto";
import { db, transaction } from "../db";
import { EmptyCart, ItemsUnavailable, PaymentDeclined, ValidationError } from "../domain/errors";
import { formatOrderNumber, fromPiastres, initialStatus, luhnOk } from "../domain/rules";
import { paymentGateway, type CardDetails } from "../adapters/payment-gateway";
import { UserRepository } from "../repositories/user.repository";
import type { PaymentMethod } from "../generated/prisma/enums";
import { events } from "../events";
import { CartService, type CartLine } from "./cart.service";
import { InventoryService } from "./inventory.service";
import { sendEmail } from "./notification.service";
import { readUpload, storePrescription, type PrescriptionUpload, type UploadedFile } from "./prescription.service";

const METHODS: PaymentMethod[] = ["CARD", "CASH_ON_DELIVERY"];

export function parseCard(body: Record<string, unknown>, now = new Date()): CardDetails {
  const errors: Record<string, string> = {};
  const number = String(body.cardNumber ?? "").replace(/\D/g, "");
  if (number.length < 13 || number.length > 19 || !luhnOk(number)) errors.cardNumber = "Enter a valid card number.";
  const holder = String(body.cardName ?? "").trim();
  if (!holder) errors.cardName = "Enter the name shown on the card.";
  let month = 0;
  let year = 0;
  const m = /^(\d{1,2})\/(\d{2}|\d{4})$/.exec(String(body.cardExpiry ?? "").replace(/\s/g, ""));
  if (m) {
    month = Number(m[1]);
    year = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  }
  const ym = now.getFullYear() * 12 + now.getMonth() + 1;
  if (!m || month < 1 || month > 12 || year * 12 + month < ym) errors.cardExpiry = "Enter a valid expiry date (MM/YY) that has not passed.";
  const cvc = String(body.cardCvc ?? "").trim();
  if (!/^\d{3,4}$/.test(cvc)) errors.cardCvc = "Enter the 3- or 4-digit security code.";
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return { holder, number, expMonth: month, expYear: year, cvc };
}

function checked(lines: CartLine[]): CartLine[] {
  if (!lines.length) throw new EmptyCart();
  const problems: Record<number, string> = {};
  for (const l of lines) if (l.problem) problems[l.productId] = l.problem;
  if (Object.keys(problems).length) throw new ItemsUnavailable(problems);
  return lines;
}

export class OrderService {
  async placeOrder(userId: number, body: Record<string, unknown>, file?: UploadedFile) {
    const errors: Record<string, string> = {};
    const method = body.paymentMethod as PaymentMethod;
    if (!METHODS.includes(method)) errors.paymentMethod = "Choose a payment method.";
    const address = await new UserRepository(db()).address(userId, Number(body.addressId) || 0); // own only (NFR-013)
    if (!address) errors.addressId = "Choose one of your delivery addresses.";
    const cart = new CartService();
    const lines = checked(await cart.lines(userId)); // FR-038
    const needsRx = lines.some((l) => l.requiresPrescription);
    let upload: PrescriptionUpload | undefined;
    if (needsRx) {
      try {
        upload = readUpload(file); // FR-039
      } catch (e) {
        if (e instanceof ValidationError) Object.assign(errors, e.errors);
        else throw e;
      }
    }
    let card: CardDetails | undefined;
    if (method === "CARD") {
      try {
        card = parseCard(body);
      } catch (e) {
        if (e instanceof ValidationError) Object.assign(errors, e.errors);
        else throw e;
      }
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);

    const expected = await cart.bill(lines);
    let auth: { transactionRef: string } | undefined;
    if (card) {
      const res = await paymentGateway().authorize(expected.total, card, `user${userId}-${randomBytes(4).toString("hex")}`); // BR-9
      if (!res.approved || !res.transactionRef) throw new PaymentDeclined(res.message || "Payment declined."); // FR-045
      auth = { transactionRef: res.transactionRef };
    }
    const storedRef = upload ? await storePrescription(upload) : null;
    try {
      return await this.create(userId, address!, method, auth, expected.total, upload, storedRef);
    } catch (err) {
      if (auth) await paymentGateway().refund(auth.transactionRef, expected.total); // reverse the authorisation
      throw err;
    }
  }

  private create(
    userId: number,
    address: { street: string; city: string; phone: string | null },
    method: PaymentMethod,
    auth: { transactionRef: string } | undefined,
    expectedTotal: number,
    upload: PrescriptionUpload | undefined,
    storedRef: string | null,
  ) {
    return transaction(async (uow) => {
      const { tx } = uow;
      // One order placement at a time (keeps order numbers sequential; stock is also guarded per row).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242)`;
      const cart = new CartService(tx);
      const lines = checked(await cart.lines(userId)); // re-check under the lock
      const b = await cart.bill(lines);
      if (b.total !== expectedTotal) {
        throw new ItemsUnavailable(Object.fromEntries(lines.map((l) => [l.productId, "The price changed. Review your cart."])));
      }
      const needsRx = lines.some((l) => l.requiresPrescription);
      if (needsRx && !upload) throw new ValidationError({ prescription: "Upload the prescription to continue." });
      const status = initialStatus(needsRx); // FR-041
      const year = new Date().getFullYear();
      const prefix = `OMS-${year}-`;
      const last = await tx.order.findFirst({ where: { orderNumber: { startsWith: prefix } }, orderBy: { orderNumber: "desc" } });
      const number = formatOrderNumber(year, last ? Number(last.orderNumber.slice(prefix.length)) + 1 : 1);
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const shippingAddress = `${address.street}, ${address.city}`;
      const order = await tx.order.create({
        data: {
          orderNumber: number,
          userId,
          status,
          paymentMethod: method,
          shippingAddress,
          shippingPhone: address.phone || user.phone,
          subtotal: fromPiastres(b.subtotal),
          deliveryFee: fromPiastres(b.deliveryFee),
          totalAmount: fromPiastres(b.total),
          items: { create: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: fromPiastres(l.price) })) }, // FR-034
          history: { create: { status, changedBy: userId, note: "Order placed" } },
          ...(auth ? { payment: { create: { amount: fromPiastres(b.total), method: "CARD", status: "PAID", transactionRef: auth.transactionRef, paidAt: new Date() } } } : {}),
          ...(upload && storedRef
            ? { prescription: { create: { userId, fileUrl: storedRef, originalName: upload.originalName, contentType: upload.contentType } } }
            : {}),
        },
      });
      await new InventoryService().reduceStock(uow, lines.map((l) => [l.productId, l.quantity]), userId, `Order ${number}`); // FR-071
      await tx.cartItem.deleteMany({ where: { cart: { userId } } });
      uow.afterCommit(() => {
        events.emit("order.created", { orderId: order.id, userId, orderNumber: number, status, total: fromPiastres(b.total) });
        if (status === "AWAITING_RX") events.emit("prescription.pending", { orderId: order.id, orderNumber: number });
        return sendEmail("order_placed", user.email, `Order ${number} received`, {
          name: user.fullName,
          number,
          lines: lines.map((l) => ({ name: l.name, quantity: l.quantity, price: fromPiastres(l.price) })),
          subtotal: fromPiastres(b.subtotal),
          deliveryFee: fromPiastres(b.deliveryFee),
          total: fromPiastres(b.total),
          method,
          status,
          address: shippingAddress,
          orderId: order.id,
        });
      });
      return order;
    });
  }
}
