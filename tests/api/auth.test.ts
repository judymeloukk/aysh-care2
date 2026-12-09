// Accounts and access control (MOD-01). IDs refer to the SE test-case table (TC-01 … TC-62).
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { disconnect } from "../../server/db";
import { admin, agentFor, app, newCustomer, uniq } from "./helpers";

afterAll(() => disconnect());

describe("registration", () => {
  it("TC-01: registers a customer whose account waits for e-mail verification", async () => {
    const email = `reg-${uniq()}@ayshcare.test`;
    const res = await request(app).post("/api/v1/auth/register").send({ fullName: "New Customer", email, phone: "01012345678", password: "Passw0rd1", confirmPassword: "Passw0rd1" });
    expect(res.status).toBe(201);
    const login = await request(app).post("/api/v1/auth/login").send({ email, password: "Passw0rd1" });
    expect(login.status).toBe(403); // TC-08: not verified yet
  });

  it("TC-02: refuses an e-mail address that is already registered", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({ fullName: "Copy", email: "customer@ayshcare.test", phone: "01012345678", password: "Passw0rd1", confirmPassword: "Passw0rd1" });
    expect(res.status).toBe(422);
    expect(res.body.error.details.email).toBeTruthy();
  });

  it("TC-03: reports every invalid field", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({ fullName: "", email: "not-an-email", phone: "12", password: "short", confirmPassword: "other" });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(["fullName", "email", "phone", "password"]));
  });
});

describe("log-in and roles", () => {
  it("TC-07: each role lands on its own start page", async () => {
    const r1 = await request(app).post("/api/v1/auth/login").send({ email: "admin@ayshcare.test", password: process.env.SEED_DEMO_PASSWORD ?? "AyshDemo2026" });
    expect(r1.body.redirectTo).toBe("/admin");
    const r2 = await request(app).post("/api/v1/auth/login").send({ email: "pharmacist@ayshcare.test", password: process.env.SEED_DEMO_PASSWORD ?? "AyshDemo2026" });
    expect(r2.body.redirectTo).toBe("/staff");
    expect(String(r1.headers["set-cookie"])).toMatch(/HttpOnly/i);
  });

  it("TC-09: the server enforces roles on every route", async () => {
    const { agent } = await newCustomer();
    expect((await request(app).get("/api/v1/cart")).status).toBe(401);
    expect((await agent.get("/api/v1/staff/orders")).status).toBe(403);
    expect((await agent.get("/api/v1/admin/users")).status).toBe(403);
    const ph = await agentFor("pharmacist@ayshcare.test");
    expect((await ph.get("/api/v1/staff/orders")).status).toBe(200);
    expect((await ph.get("/api/v1/admin/settings")).status).toBe(403);
  });

  it("TC-10: locks the account after 5 failed log-ins", async () => {
    const { email, password } = await newCustomer();
    for (let i = 0; i < 5; i++) await request(app).post("/api/v1/auth/login").send({ email, password: "Wrong-pass1" });
    const res = await request(app).post("/api/v1/auth/login").send({ email, password });
    expect(res.status).toBe(403);
  });

  it("TC-12: log-out ends the session; /auth/session answers guests quietly", async () => {
    const { agent } = await newCustomer();
    expect((await agent.get("/api/v1/auth/session")).body.user.role).toBe("CUSTOMER");
    expect((await agent.post("/api/v1/auth/logout")).status).toBe(204);
    const after = await agent.get("/api/v1/auth/session");
    expect(after.status).toBe(200);
    expect(after.body.user).toBeNull();
  });

  it("TC-13 / TC-14: admin finds a user and deactivation blocks log-in", async () => {
    const { email, password } = await newCustomer();
    const a = await admin();
    const list = await a.get(`/api/v1/admin/users?q=${encodeURIComponent(email)}`);
    expect(list.body.total).toBe(1);
    const id = list.body.items[0].id;
    expect((await a.post(`/api/v1/admin/users/${id}/deactivate`)).body.isActive).toBe(false);
    expect((await request(app).post("/api/v1/auth/login").send({ email, password })).status).toBe(403);
  });
});

describe("account", () => {
  it("TC-05 / TC-06: updates the profile and manages addresses", async () => {
    const { agent } = await newCustomer();
    const p = await agent.patch("/api/v1/account/profile").send({ fullName: "Renamed Customer", phone: "01112345678" });
    expect(p.body.fullName).toBe("Renamed Customer");
    const add = await agent.post("/api/v1/account/addresses").send({ street: "2 Second St", city: "Giza", phone: "01012345678" });
    const list = await agent.post(`/api/v1/account/addresses/${add.body.id}/default`);
    expect(list.body.items.find((a: { id: number }) => a.id === add.body.id).isDefault).toBe(true);
  });

  it("TC-62: a customer can remove their personal data", async () => {
    const { agent, email, password } = await newCustomer();
    expect((await agent.post("/api/v1/account/remove").send({ password })).status).toBe(200);
    expect((await request(app).post("/api/v1/auth/login").send({ email, password })).status).toBe(401);
  });
});
