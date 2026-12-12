import type { OrderStatus, PaymentMethod } from "./types";

/** "500.00" → "500 EGP", "42.50" → "42.50 EGP". Prices arrive from the API as decimal strings. */
export function egp(value: string | number): string {
  const n = Number(value);
  return `${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} EGP`;
}

export function date(value: string | Date, withTime = false): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Africa/Cairo",
  });
}

/** Order states as customers and staff read them (SM-01). */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Pending",
  AWAITING_RX: "Waiting for prescription check",
  CONFIRMED: "Confirmed",
  SHIPPED: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const STATUS_TONE: Record<OrderStatus, "wait" | "info" | "go" | "done" | "stop"> = {
  PENDING: "wait",
  AWAITING_RX: "wait",
  CONFIRMED: "info",
  SHIPPED: "go",
  DELIVERED: "done",
  CANCELLED: "stop",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = { CARD: "Card", CASH_ON_DELIVERY: "Cash on delivery" };

/** Steps of the customer timeline, in order (cancellation is shown separately). */
export const TRACK_STEPS: OrderStatus[] = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
