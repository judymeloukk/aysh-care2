// Pharmacist co-pilot: interactions, repeated active ingredients, allergies, long-term conditions and same-medicine alternatives.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { disconnect } from "../../server/db";
import { admin, newCustomer, newProduct, pharmacist, uniq, type Agent } from "./helpers";
import type { CopilotReport } from "../../src/lib/types";

let adminAgent: Agent;
let staff: Agent;
beforeAll(async () => {
  adminAgent = await admin();
  staff = await pharmacist();
});
afterAll(() => disconnect());

async function order(agent: Agent, addressId: number, productIds: number[]) {
  for (const productId of productIds) expect((await agent.post("/api/v1/cart/items").send({ productId, quantity: 1 })).status).toBeLessThan(300);
  const res = await agent.post("/api/v1/orders").field("paymentMethod", "CASH_ON_DELIVERY").field("addressId", String(addressId));
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { id: number; orderNumber: string };
}

const report = async (orderId: number) => {
  const res = await staff.get(`/api/v1/staff/orders/${orderId}/copilot`);
  expect(res.status).toBe(200);
  return res.body as CopilotReport;
};

describe("pharmacist co-pilot", () => {
  it("flags the same active ingredient twice, with the NHS source for paracetamol", async () => {
    const a = await newProduct(adminAgent, { ingredients: "Paracetamol", strength: "500 mg" });
    const b = await newProduct(adminAgent, { ingredients: "paracetamol, pseudoephedrine" });
    const { agent, addressId } = await newCustomer();
    const o = await order(agent, addressId, [a.id, b.id]);
    const r = await report(o.id);
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({ kind: "DUPLICATE", severity: "MODERATE" });
    expect(r.findings[0].message).toContain("paracetamol");
    expect(r.findings[0].source?.url).toContain("nhs.uk");
    expect(r.checked).toEqual([a.name, b.name]);
  });

  it("flags two NSAIDs as serious, but not a gel on the skin", async () => {
    const tablet1 = await newProduct(adminAgent, { ingredients: "ibuprofen" });
    const tablet2 = await newProduct(adminAgent, { ingredients: "diclofenac" });
    const gel = await newProduct(adminAgent, { ingredients: "diclofenac", form: "Gel" });
    const { agent, addressId } = await newCustomer();
    const r = await report((await order(agent, addressId, [tablet1.id, tablet2.id])).id);
    expect(r.findings.map((f) => [f.kind, f.severity])).toEqual([["INTERACTION", "MAJOR"]]);

    const other = await newCustomer();
    const r2 = await report((await order(other.agent, other.addressId, [tablet1.id, gel.id])).id);
    expect(r2.findings).toHaveLength(0);
    const r3 = await report((await order(other.agent, other.addressId, [tablet2.id, gel.id])).id);
    // the gel and the tablet share diclofenac (a note), and the earlier order's ibuprofen meets the diclofenac tablet
    expect(r3.findings.map((f) => [f.kind, f.severity])).toEqual(
      expect.arrayContaining([
        ["INTERACTION", "MAJOR"],
        ["DUPLICATE", "INFO"],
      ]),
    );
  });

  it("checks against what the customer bought in the last 30 days", async () => {
    const bisoprolol = await newProduct(adminAgent, { ingredients: "bisoprolol", strength: "5 mg" });
    const ibuprofen = await newProduct(adminAgent, { ingredients: "ibuprofen" });
    const { agent, addressId } = await newCustomer();
    const first = await order(agent, addressId, [bisoprolol.id]);
    const second = await order(agent, addressId, [ibuprofen.id]);
    const r = await report(second.id);
    expect(r.earlierMedicines).toBe(1);
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({ kind: "INTERACTION", severity: "MODERATE" });
    expect(r.findings[0].earlierOrder).toMatchObject({ id: first.id, orderNumber: first.orderNumber });
  });

  it("warns about declared long-term conditions, using the NHS list for each ingredient", async () => {
    const diclofenac = await newProduct(adminAgent, { ingredients: "diclofenac", strength: "50 mg" });
    const gel = await newProduct(adminAgent, { ingredients: "diclofenac", form: "Gel" });
    const paracetamol = await newProduct(adminAgent, { ingredients: "paracetamol", strength: "500 mg" });
    const { agent, addressId } = await newCustomer();
    const saved = await agent.put("/api/v1/account/conditions").send({ conditions: ["high-blood-pressure", "made-up", "stomach-ulcer", "stomach-ulcer"] });
    expect(saved.status).toBe(200);
    expect(saved.body.conditions).toEqual(["high-blood-pressure", "stomach-ulcer"]);
    expect(saved.body.conditionOptions.length).toBeGreaterThan(5);

    const r = await report((await order(agent, addressId, [diclofenac.id, gel.id, paracetamol.id])).id);
    expect(r.conditions).toEqual(["High blood pressure", "Stomach ulcer (now or in the past)"]);
    const conditionFindings = r.findings.filter((f) => f.kind === "CONDITION");
    // one finding for the diclofenac tablet (both conditions); none for the gel or for paracetamol (kidney/liver only)
    expect(conditionFindings).toHaveLength(1);
    expect(conditionFindings[0]).toMatchObject({ severity: "MAJOR", title: `${diclofenac.name}: customer's high blood pressure and stomach ulcer (now or in the past)` });
    expect(conditionFindings[0].source?.url).toContain("nhs.uk/medicines/diclofenac");
  });

  it("offers the same medicine in stock when a medicine in the order runs out", async () => {
    const strength = `${Date.now() % 100000} mg`;
    const lastPack = await newProduct(adminAgent, { ingredients: "loratadine", strength, stock: 1 });
    const other = await newProduct(adminAgent, { ingredients: "loratadine", strength, stock: 20 });
    const otherStrength = await newProduct(adminAgent, { ingredients: "loratadine", strength: "1 mg", stock: 20 });
    const { agent, addressId } = await newCustomer();
    const r = await report((await order(agent, addressId, [lastPack.id])).id);
    expect(r.alternatives).toHaveLength(1);
    expect(r.alternatives[0]).toMatchObject({ productId: lastPack.id, inStock: 0 });
    const names = r.alternatives[0].options.map((o) => o.name);
    expect(names).toContain(other.name);
    expect(names).not.toContain(otherStrength.name);

    const plenty = await report((await order(agent, addressId, [other.id])).id);
    expect(plenty.alternatives).toHaveLength(0);
  });

  it("warns about a declared allergy; only known allergy groups are kept", async () => {
    const amox = await newProduct(adminAgent, { ingredients: "amoxicillin, clavulanic acid", strength: "875 mg / 125 mg" });
    const { agent, addressId } = await newCustomer();
    const saved = await agent.put("/api/v1/account/allergies").send({ allergies: ["penicillin", "made-up", "penicillin"] });
    expect(saved.status).toBe(200);
    expect(saved.body.allergies).toEqual(["penicillin"]);
    expect(saved.body.allergyOptions.length).toBeGreaterThan(2);
    const r = await report((await order(agent, addressId, [amox.id])).id);
    expect(r.allergies).toEqual(["Penicillin antibiotics"]);
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]).toMatchObject({ kind: "ALLERGY", severity: "MAJOR" });
    expect(r.findings[0].message).toContain("amoxicillin");
  });

  it("reports nothing for unrelated medicines and lists products without drug data", async () => {
    const a = await newProduct(adminAgent, { ingredients: "loratadine" });
    const b = await newProduct(adminAgent);
    const { agent, addressId } = await newCustomer();
    const r = await report((await order(agent, addressId, [a.id, b.id])).id);
    expect(r.findings).toEqual([]);
    expect(r.notChecked).toEqual([b.name]);
  });

  it("is for staff only", async () => {
    const p = await newProduct(adminAgent, { ingredients: "loratadine" });
    const { agent, addressId } = await newCustomer();
    const o = await order(agent, addressId, [p.id]);
    expect((await agent.get(`/api/v1/staff/orders/${o.id}/copilot`)).status).toBe(403);
    expect((await staff.get("/api/v1/staff/orders/99999999/copilot")).status).toBe(404);
  });

  it("offers the same medicine in stock: same ingredients and strength only", async () => {
    const ing = `testinium-${uniq()}`;
    const out = await newProduct(adminAgent, { ingredients: ing, strength: "10 mg", stock: 0 });
    const same = await newProduct(adminAgent, { ingredients: ing, strength: "10mg", stock: 5, price: "20.00" });
    await newProduct(adminAgent, { ingredients: ing, strength: "20 mg", stock: 5 }); // other strength
    await newProduct(adminAgent, { ingredients: `${ing}, caffeine`, strength: "10 mg", stock: 5 }); // other mix
    await newProduct(adminAgent, { ingredients: ing, strength: "10 mg", stock: 0 }); // also out of stock
    const pub = await adminAgent.get(`/api/v1/products/${out.id}/alternatives`);
    expect(pub.body.items.map((x: { id: number }) => x.id)).toEqual([same.id]);
    const desk = await staff.get(`/api/v1/staff/products/${out.id}/alternatives`);
    expect(desk.body.items[0]).toMatchObject({ id: same.id, inStock: 5, price: "20.00" });
    const product = await adminAgent.get(`/api/v1/products/${same.id}`);
    expect(product.body).toMatchObject({ activeIngredients: [ing], strength: "10mg" });
  });
});
