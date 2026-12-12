// Unit tests for the domain rules (server/domain/rules.ts) and card parsing. Test IDs follow the SE test-case table.
import { describe, expect, it } from "vitest";
import { allowedNext, availability, bill, canCancel, formatOrderNumber, initialStatus, luhnOk, passwordProblems, toPiastres } from "../../server/domain/rules";
import { parseCard } from "../../server/services/order.service";

describe("TC-24 / TC-25 bill calculation and free delivery (FR-031..FR-033, BR-3)", () => {
  it("adds the delivery fee below the threshold", () => {
    expect(bill([[toPiastres("33.00"), 2]], 3000, 50000)).toEqual({ subtotal: 6600, deliveryFee: 3000, total: 9600, freeDelivery: false });
  });
  it("makes delivery free at or above the threshold", () => {
    expect(bill([[25000, 2]], 3000, 50000)).toEqual({ subtotal: 50000, deliveryFee: 0, total: 50000, freeDelivery: true });
  });
  it("charges nothing for an empty cart", () => {
    expect(bill([], 3000, 50000).total).toBe(0);
  });
  it("works in piastres, so decimal prices do not drift", () => {
    expect(bill([[toPiastres("0.10"), 3]], 0, 1_000_000).subtotal).toBe(30);
  });
});

describe("TC-42 order status workflow (SM-01, FR-059)", () => {
  it("allows only the next step by hand", () => {
    expect(allowedNext("PENDING")).toBe("CONFIRMED");
    expect(allowedNext("CONFIRMED")).toBe("SHIPPED");
    expect(allowedNext("SHIPPED")).toBe("DELIVERED");
    expect(allowedNext("DELIVERED")).toBeNull();
  });
  it("TC-40: AWAITING_RX cannot be moved by hand, only through prescription review (BR-1)", () => {
    expect(allowedNext("AWAITING_RX")).toBeNull();
    expect(initialStatus(true)).toBe("AWAITING_RX");
    expect(initialStatus(false)).toBe("PENDING");
  });
  it("TC-44: cancellation is possible only before shipping (FR-063)", () => {
    expect(canCancel("CONFIRMED")).toBe(true);
    expect(canCancel("SHIPPED")).toBe(false);
    expect(canCancel("DELIVERED")).toBe(false);
  });
  it("formats order numbers as OMS-YYYY-nnnnnn", () => {
    expect(formatOrderNumber(2026, 42)).toBe("OMS-2026-000042");
  });
});

describe("TC-03 password policy (FR-002, NFR-010)", () => {
  it("rejects short, letter-only and digit-only passwords", () => {
    expect(passwordProblems("abc1")).not.toHaveLength(0);
    expect(passwordProblems("abcdefgh")).not.toHaveLength(0);
    expect(passwordProblems("12345678")).not.toHaveLength(0);
    expect(passwordProblems("Passw0rd1")).toHaveLength(0);
  });
});

describe("TC-32 / TC-33 card checks before the gateway (FR-043..FR-045)", () => {
  it("checks the Luhn digit", () => {
    expect(luhnOk("4242424242424242")).toBe(true);
    expect(luhnOk("4242424242424241")).toBe(false);
  });
  it("accepts a valid card and rejects bad fields with field messages", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    expect(parseCard({ cardNumber: "4242 4242 4242 4242", cardName: "Test", cardExpiry: "12/30", cardCvc: "123" }, now).number).toBe("4242424242424242");
    expect(() => parseCard({ cardNumber: "1234", cardName: "", cardExpiry: "01/20", cardCvc: "1" }, now)).toThrowError(/fields need attention/);
  });
});

describe("availability labels (FR-019)", () => {
  it("shows in stock, low and out of stock", () => {
    expect(availability(50, 10).level).toBe("in");
    expect(availability(3, 10)).toEqual({ label: "Only 3 left", level: "low" });
    expect(availability(0, 10).level).toBe("out");
  });
});
