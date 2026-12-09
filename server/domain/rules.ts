/**
 * Pure business rules with no I/O, so they can be unit-tested directly (ported from domain.py).
 * Money is handled in integer piastres (1 EGP = 100 piastres) to avoid floating-point errors.
 */
import type { OrderStatus } from "../generated/prisma/enums";

export type Piastres = number;

export const toPiastres = (value: string | number | { toString(): string }): Piastres =>
  Math.round(Number(value.toString()) * 100);

export const fromPiastres = (p: Piastres): string => (p / 100).toFixed(2);

export interface Bill {
  subtotal: Piastres;
  deliveryFee: Piastres;
  total: Piastres;
  freeDelivery: boolean;
}

/** FR-031..FR-033, BR-3. lines: (unit price in piastres, quantity). */
export function bill(lines: Array<[Piastres, number]>, deliveryFee: Piastres, freeThreshold: Piastres): Bill {
  const subtotal = lines.reduce((sum, [price, qty]) => sum + price * qty, 0);
  const fee = subtotal === 0 || subtotal >= freeThreshold ? 0 : deliveryFee;
  return { subtotal, deliveryFee: fee, total: subtotal + fee, freeDelivery: subtotal > 0 && fee === 0 };
}

// ---- order life-cycle (SM-01, FR-041, FR-056, FR-059, FR-063, BR-1, BR-2) ----------------------------
export const ORDER_STATUSES: OrderStatus[] = ["PENDING", "AWAITING_RX", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];
const STAFF_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: "CONFIRMED",
  CONFIRMED: "SHIPPED",
  SHIPPED: "DELIVERED",
};
export const CANCELLABLE: OrderStatus[] = ["PENDING", "AWAITING_RX", "CONFIRMED"];
export const OPEN_STATUSES: OrderStatus[] = ["PENDING", "AWAITING_RX", "CONFIRMED", "SHIPPED"];

/** The only status staff may set by hand. AWAITING_RX leaves only through prescription review (BR-1). */
export const allowedNext = (status: OrderStatus): OrderStatus | null => STAFF_TRANSITIONS[status] ?? null;

export const canCancel = (status: OrderStatus): boolean => CANCELLABLE.includes(status);

/** Initial status of a new order (FR-041). */
export const initialStatus = (containsRx: boolean): OrderStatus => (containsRx ? "AWAITING_RX" : "PENDING");

/** Luhn check for card numbers. */
export function luhnOk(number: string): boolean {
  if (!/^\d+$/.test(number)) return false;
  let sum = 0;
  [...number].reverse().forEach((ch, i) => {
    let d = Number(ch);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  });
  return sum % 10 === 0;
}

/** Order number format OMS-YYYY-nnnnnn (FR-040). */
export const formatOrderNumber = (year: number, seq: number): string =>
  `OMS-${year}-${String(seq).padStart(6, "0")}`;

/** Availability label shown on product lists and details (FR-019, FR-020). */
export function availability(qty: number, reorderLevel: number): { label: string; level: "in" | "low" | "out" } {
  if (qty <= 0) return { label: "Out of stock", level: "out" };
  if (qty <= reorderLevel) return { label: `Only ${qty} left`, level: "low" };
  return { label: "In stock", level: "in" };
}

/** Password policy (FR-002, NFR-010): at least 8 characters with at least one letter and one digit. */
export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < 8) problems.push("Use at least 8 characters.");
  if (!/[A-Za-z]/.test(password)) problems.push("Include at least one letter.");
  if (!/\d/.test(password)) problems.push("Include at least one digit.");
  return problems;
}
