// AI prescription check end to end, with a fake reviewer in place of the Claude API (no network, no cost).
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { db, disconnect } from "../../server/db";
import { setPrescriptionReviewer, type IPrescriptionReviewer, type RxReview, type RxReviewInput } from "../../server/adapters/prescription-reviewer";
import { reviewWithAi } from "../../server/services/prescription-ai.service";
import { admin, newCustomer, newProduct, pharmacist, PNG, type Agent } from "./helpers";

let adminAgent: Agent;
beforeAll(async () => {
  adminAgent = await admin();
});
afterEach(() => setPrescriptionReviewer(null));
afterAll(() => disconnect());

class FakeReviewer implements IPrescriptionReviewer {
  readonly model = "fake-reviewer";
  calls: RxReviewInput[] = [];
  constructor(private answer: Partial<RxReview> | Error) {}
  async review(input: RxReviewInput): Promise<RxReview> {
    this.calls.push(input);
    if (this.answer instanceof Error) throw this.answer;
    return { decision: "APPROVE", confidence: 0.95, reason: "The prescription covers the order.", notCovered: [], isPrescription: true, readable: true, model: this.model, ...this.answer };
  }
}

async function rxOrder(stock = 5, quantity = 1) {
  const p = await newProduct(adminAgent, { rx: true, stock });
  const { agent, addressId } = await newCustomer();
  await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity });
  const res = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId)).attach("prescription", PNG, { filename: "rx.png", contentType: "image/png" });
  expect(res.status).toBe(201);
  expect(res.body.status).toBe("AWAITING_RX");
  return { orderId: res.body.id as number, productId: p.id, productName: p.name as string, agent };
}

const stockOf = async (id: number) => (await db().inventory.findUnique({ where: { productId: id } }))!.quantityInStock;

describe("AI prescription check", () => {
  it("approves on its own when sure: order confirmed, no staff user, the AI's note in the history", async () => {
    const fake = new FakeReviewer({});
    setPrescriptionReviewer(fake);
    const { orderId, productName, agent } = await rxOrder();
    expect(await reviewWithAi(orderId)).toBe("APPROVED");

    expect(fake.calls[0].contentType).toBe("image/png");
    expect(fake.calls[0].lines.some((l) => l.name === productName && l.requiresPrescription)).toBe(true);
    const order = await agent.get(`/api/v1/orders/${orderId}`);
    expect(order.body.status).toBe("CONFIRMED");
    expect(order.body.prescription.status).toBe("APPROVED");
    expect(order.body.prescription.reviewer).toBeNull();
    expect(order.body.prescription.aiDecision).toBe("APPROVE");
    const last = await db().orderStatusHistory.findFirst({ where: { orderId }, orderBy: { id: "desc" } });
    expect(last?.changedBy).toBeNull();
    expect(last?.note).toContain("AI check");
    expect(await reviewWithAi(orderId)).toBe("SKIPPED"); // only once
  });

  it("rejects on its own when sure: order cancelled, stock restored, reason kept for the customer", async () => {
    setPrescriptionReviewer(new FakeReviewer({ decision: "REJECT", reason: "The prescription does not list this medicine." }));
    const { orderId, productId, agent } = await rxOrder(4, 2);
    expect(await stockOf(productId)).toBe(2);
    expect(await reviewWithAi(orderId)).toBe("REJECTED");
    const order = await agent.get(`/api/v1/orders/${orderId}`);
    expect(order.body.status).toBe("CANCELLED");
    expect(order.body.prescription.reviewNote).toBe("The prescription does not list this medicine.");
    expect(await stockOf(productId)).toBe(4);
  });

  it("leaves unsure cases to the pharmacist with its note", async () => {
    setPrescriptionReviewer(new FakeReviewer({ decision: "UNSURE", confidence: 0.4, reason: "The handwriting is hard to read." }));
    const { orderId } = await rxOrder();
    expect(await reviewWithAi(orderId)).toBe("PHARMACIST");
    const ph = await pharmacist();
    const queue = await ph.get("/api/v1/staff/prescriptions");
    const row = queue.body.items.find((r: { orderId: number }) => r.orderId === orderId);
    expect(row.aiDecision).toBe("UNSURE");
    expect(row.aiReason).toBe("The handwriting is hard to read.");
    const approved = await ph.post(`/api/v1/staff/orders/${orderId}/prescription/approve`);
    expect(approved.body.status).toBe("CONFIRMED");
  });

  it("falls back to the pharmacist when the AI service fails", async () => {
    setPrescriptionReviewer(new FakeReviewer(new Error("network down")));
    const { orderId } = await rxOrder();
    expect(await reviewWithAi(orderId)).toBe("PHARMACIST");
    const rx = await db().prescription.findUnique({ where: { orderId } });
    expect(rx?.status).toBe("PENDING");
    expect(rx?.aiDecision).toBe("ERROR");
  });

  it("does nothing when the AI check is off (no API key)", async () => {
    const { orderId } = await rxOrder();
    expect(await reviewWithAi(orderId)).toBe("SKIPPED");
  });
});
