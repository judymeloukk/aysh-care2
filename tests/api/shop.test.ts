// Catalogue, cart and orders (MOD-02 … MOD-07). IDs refer to the SE test-case table.
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, disconnect } from "../../server/db";
import { admin, app, newCustomer, newProduct, pharmacist, PNG, type Agent } from "./helpers";

let adminAgent: Agent;
beforeAll(async () => {
  adminAgent = await admin();
});
afterAll(() => disconnect());

const stockOf = async (id: number) => (await db().inventory.findUnique({ where: { productId: id } }))!.quantityInStock;

describe("catalogue", () => {
  it("TC-15 / TC-18 / TC-19: search, filters, pagination and suggestions", async () => {
    const all = await request(app).get("/api/v1/products?pageSize=5");
    expect(all.status).toBe(200);
    expect(all.body.items.length).toBeLessThanOrEqual(5);
    expect(all.body.totalPages).toBeGreaterThan(1);
    const rx = await request(app).get("/api/v1/products?rx=1&pageSize=48");
    expect(rx.body.items.every((p: { requiresPrescription: boolean }) => p.requiresPrescription)).toBe(true);
    const none = await request(app).get("/api/v1/products?q=zzzz-no-such-medicine");
    expect(none.body.total).toBe(0);
    expect(none.body.suggestions.length).toBeGreaterThan(0);
  });

  it("TC-16 / TC-17: product details; hidden products are not visible", async () => {
    const p = await newProduct(adminAgent);
    const ok = await request(app).get(`/api/v1/products/${p.id}`);
    expect(ok.body).toMatchObject({ id: p.id, name: p.name, inStock: true });
    expect(ok.body).not.toHaveProperty("costPrice");
    await adminAgent.post(`/api/v1/admin/products/${p.id}/hide`);
    expect((await request(app).get(`/api/v1/products/${p.id}`)).status).toBe(404);
  });

  it("TC-61: injection attempts are treated as plain text", async () => {
    const res = await request(app).get(`/api/v1/products?q=${encodeURIComponent("' OR 1=1; DROP TABLE products; --")}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect((await request(app).get("/api/v1/products")).body.total).toBeGreaterThan(0);
  });
});

describe("cart", () => {
  it("TC-20 / TC-22 / TC-23: add, change, limit and remove", async () => {
    const p = await newProduct(adminAgent, { stock: 30, price: "40.00" });
    const { agent } = await newCustomer();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 2 });
    const again = await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    expect(again.body.lines[0].quantity).toBe(3); // same product adds to the line (FR-026)
    expect(again.body.bill).toMatchObject({ subtotal: "120.00", deliveryFee: "30.00", total: "150.00" });
    const tooMany = await agent.patch(`/api/v1/cart/items/${p.id}`).send({ quantity: 11 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe("QUANTITY_EXCEEDED");
    const removed = await agent.delete(`/api/v1/cart/items/${p.id}`);
    expect(removed.body.lines).toHaveLength(0);
  });
});

describe("orders and payment", () => {
  it("TC-31 / TC-26: cash-on-delivery order reduces stock and freezes the price", async () => {
    const p = await newProduct(adminAgent, { stock: 10, price: "60.00" });
    const { agent, addressId } = await newCustomer();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 2 });
    const res = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("PENDING");
    expect(await stockOf(p.id)).toBe(8);
    await adminAgent.put(`/api/v1/admin/products/${p.id}`).field("name", p.name).field("categoryId", String((await request(app).get("/api/v1/categories")).body.items[0].id)).field("price", "99.00").field("reorderLevel", "2").field("expiryDate", `${new Date().getFullYear() + 2}-01-31`);
    const order = await agent.get(`/api/v1/orders/${res.body.id}`);
    expect(order.body.items[0].unitPrice).toBe("60");
    expect((await agent.get("/api/v1/cart")).body.lines).toHaveLength(0);
  });

  it("TC-33 / TC-56: a declined card creates no order and no card data is stored", async () => {
    const p = await newProduct(adminAgent, { stock: 5 });
    const { agent, addressId } = await newCustomer();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    const res = await agent
      .post("/api/v1/orders")
      .field("paymentMethod", "CARD")
      .field("addressId", String(addressId))
      .field("cardName", "Test Holder")
      .field("cardNumber", "4000 0000 0000 0002")
      .field("cardExpiry", "12/30")
      .field("cardCvc", "123");
    expect(res.status).toBe(402);
    expect(await stockOf(p.id)).toBe(5);
    expect((await agent.get("/api/v1/orders")).body.total).toBe(0);
    const ok = await agent.post("/api/v1/orders").field("paymentMethod", "CARD").field("addressId", String(addressId)).field("cardName", "Test Holder").field("cardNumber", "4242424242424242").field("cardExpiry", "12/30").field("cardCvc", "123");
    expect(ok.status).toBe(201);
    const pay = await db().payment.findUnique({ where: { orderId: ok.body.id } });
    expect(pay?.status).toBe("PAID");
    expect(JSON.stringify(pay)).not.toContain("4242424242424242");
  });

  it("TC-30 / TC-36 / TC-38: prescription orders need a valid upload and wait for the pharmacist", async () => {
    const p = await newProduct(adminAgent, { rx: true, stock: 5 });
    const { agent, addressId } = await newCustomer();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    const missing = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId));
    expect(missing.status).toBe(422);
    expect(missing.body.error.details.prescription).toBeTruthy();
    const wrongType = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId)).attach("prescription", Buffer.from("not an image"), { filename: "rx.png", contentType: "image/png" });
    expect(wrongType.status).toBe(422);
    const res = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId)).attach("prescription", PNG, { filename: "rx.png", contentType: "image/png" });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("AWAITING_RX");

    const ph = await pharmacist();
    const bypass = await ph.post(`/api/v1/staff/orders/${res.body.id}/status`).send({ status: "CONFIRMED" });
    expect(bypass.status).toBe(409); // TC-40: no confirming around the prescription check
    const queue = await ph.get("/api/v1/staff/prescriptions");
    expect(queue.body.items.some((r: { orderId: number }) => r.orderId === res.body.id)).toBe(true);
    const approved = await ph.post(`/api/v1/staff/orders/${res.body.id}/prescription/approve`);
    expect(approved.body.status).toBe("CONFIRMED");
    expect(approved.body.prescription.status).toBe("APPROVED");
  });

  it("TC-39 / TC-35: rejecting a prescription cancels the order, refunds the card and restores stock", async () => {
    const p = await newProduct(adminAgent, { rx: true, stock: 4 });
    const { agent, addressId } = await newCustomer();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 2 });
    const res = await agent
      .post("/api/v1/orders")
      .field("paymentMethod", "CARD")
      .field("addressId", String(addressId))
      .field("cardName", "Test Holder")
      .field("cardNumber", "4242424242424242")
      .field("cardExpiry", "12/30")
      .field("cardCvc", "123")
      .attach("prescription", PNG, { filename: "rx.png", contentType: "image/png" });
    expect(await stockOf(p.id)).toBe(2);
    const ph = await pharmacist();
    expect((await ph.post(`/api/v1/staff/orders/${res.body.id}/prescription/reject`).send({ reason: "" })).status).toBe(422);
    const rejected = await ph.post(`/api/v1/staff/orders/${res.body.id}/prescription/reject`).send({ reason: "The prescription is unreadable." });
    expect(rejected.body.status).toBe("CANCELLED");
    expect(rejected.body.payment.status).toBe("REFUNDED");
    expect(await stockOf(p.id)).toBe(4);
  });

  it("TC-37 / TC-55: customers cannot see each other's orders or prescriptions", async () => {
    const p = await newProduct(adminAgent, { rx: true, stock: 3 });
    const owner = await newCustomer();
    await owner.agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    const order = await owner.agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(owner.addressId)).attach("prescription", PNG, { filename: "rx.png", contentType: "image/png" });
    const other = await newCustomer();
    expect((await other.agent.get(`/api/v1/orders/${order.body.id}`)).status).toBe(404);
    expect((await other.agent.get(`/api/v1/orders/${order.body.id}/prescription`)).status).toBe(404);
    const own = await owner.agent.get(`/api/v1/orders/${order.body.id}/prescription`);
    expect(own.status).toBe(200);
    expect(own.headers["content-type"]).toContain("image/png");
  });

  it("TC-42 / TC-44: staff move the order step by step; customers cancel only before shipping", async () => {
    const p = await newProduct(adminAgent, { stock: 6 });
    const { agent, addressId } = await newCustomer();
    const ph = await pharmacist();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    const a = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId));
    expect((await ph.post(`/api/v1/staff/orders/${a.body.id}/status`).send({ status: "SHIPPED" })).status).toBe(409);
    await ph.post(`/api/v1/staff/orders/${a.body.id}/status`).send({ status: "CONFIRMED" });
    await ph.post(`/api/v1/staff/orders/${a.body.id}/status`).send({ status: "SHIPPED" });
    expect((await agent.post(`/api/v1/orders/${a.body.id}/cancel`).send({})).status).toBe(409);
    const done = await ph.post(`/api/v1/staff/orders/${a.body.id}/status`).send({ status: "DELIVERED" });
    expect(done.body.history.map((h: { status: string }) => h.status)).toEqual(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"]);
    expect(done.body.payment.status).toBe("PAID"); // TC-34: cash recorded on delivery

    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 2 });
    const b = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId));
    const before = await stockOf(p.id);
    const cancelled = await agent.post(`/api/v1/orders/${b.body.id}/cancel`).send({ reason: "Changed my mind" });
    expect(cancelled.body.status).toBe("CANCELLED");
    expect(await stockOf(p.id)).toBe(before + 2);
  });

  it("TC-60: two customers cannot both buy the last unit", async () => {
    const p = await newProduct(adminAgent, { stock: 1 });
    const c1 = await newCustomer();
    const c2 = await newCustomer();
    await c1.agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    await c2.agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 1 });
    const [r1, r2] = await Promise.all([
      c1.agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(c1.addressId)),
      c2.agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(c2.addressId)),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
    expect(await stockOf(p.id)).toBe(0);
  });
});

describe("inventory, settings and audit", () => {
  it("TC-49 / TC-50 / TC-51: restock, low-stock alert and audit entries", async () => {
    const p = await newProduct(adminAgent, { stock: 3 });
    const ph = await pharmacist();
    const row = await ph.get(`/api/v1/staff/inventory?q=${encodeURIComponent(p.name)}`);
    expect(row.body.items[0]).toMatchObject({ productId: p.id, low: false });
    expect((await ph.get(`/api/v1/staff/inventory?low=1&q=${encodeURIComponent(p.name)}`)).body.items).toHaveLength(0);
    const { agent, addressId } = await newCustomer();
    await agent.post("/api/v1/cart/items").send({ productId: p.id, quantity: 2 });
    await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId));
    const alert = await db().stockAlert.findFirst({ where: { productId: p.id, isResolved: false } });
    expect(alert).not.toBeNull();
    expect((await ph.post(`/api/v1/staff/inventory/${p.id}/restock`).send({ quantity: 10 })).body.quantityInStock).toBe(11);
    const audit = await adminAgent.get("/api/v1/admin/audit?entity=INVENTORY&pageSize=50");
    expect(audit.body.items.some((e: { entityId: number; action: string }) => e.entityId === p.id && e.action === "RESTOCK")).toBe(true);
  });

  it("TC-25: the admin changes the delivery fee and carts use it at once", async () => {
    const before = (await adminAgent.get("/api/v1/admin/settings")).body.items as Array<{ key: string; value: string }>;
    const values = Object.fromEntries(before.map((s) => [s.key, s.value]));
    try {
      const bad = await adminAgent.put("/api/v1/admin/settings").send({ ...values, delivery_fee: "-5" });
      expect(bad.status).toBe(422);
      await adminAgent.put("/api/v1/admin/settings").send({ ...values, delivery_fee: "25" });
      expect((await request(app).get("/api/v1/store")).body.delivery.fee).toBe("25.00");
    } finally {
      await adminAgent.put("/api/v1/admin/settings").send(values);
    }
  });
});
