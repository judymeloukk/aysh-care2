// Accounts and access control (MOD-01). IDs refer to the SE test-case table (TC-01 … TC-62).
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { config } from "../../server/config";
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

  it("TC-01b: without real e-mail (AUTO_VERIFY_EMAIL) the new account can log in at once", async () => {
    config.autoVerifyEmail = true;
    try {
      const email = `auto-${uniq()}@ayshcare.test`;
      const res = await request(app).post("/api/v1/auth/register").send({ fullName: "Demo Visitor", email, phone: "01012345678", password: "Passw0rd1", confirmPassword: "Passw0rd1" });
      expect(res.status).toBe(201);
      expect(res.body.active).toBe(true);
      const login = await request(app).post("/api/v1/auth/login").send({ email, password: "Passw0rd1" });
      expect(login.status).toBe(200);
      expect(login.body.redirectTo).toBe("/medicine");
    } finally {
      config.autoVerifyEmail = false;
    }
  });

  it("TC-01c: an account still waiting for its link opens at log-in once AUTO_VERIFY_EMAIL is on", async () => {
    const email = `wait-${uniq()}@ayshcare.test`;
    await request(app).post("/api/v1/auth/register").send({ fullName: "Early Visitor", email, phone: "01012345678", password: "Passw0rd1", confirmPassword: "Passw0rd1" });
    expect((await request(app).post("/api/v1/auth/login").send({ email, password: "Passw0rd1" })).status).toBe(403);
    config.autoVerifyEmail = true;
    try {
      expect((await request(app).post("/api/v1/auth/login").send({ email, password: "Wrong0000" })).status).toBe(401);
      expect((await request(app).post("/api/v1/auth/login").send({ email, password: "Passw0rd1" })).status).toBe(200);
    } finally {
      config.autoVerifyEmail = false;
    }
    expect((await request(app).post("/api/v1/auth/login").send({ email, password: "Passw0rd1" })).status).toBe(200); // stays active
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

  it("TC-12: refresh rotates the token and a reused one ends the session; log-out ends the session", async () => {
    const { agent, email, password } = await newCustomer();

    // Refresh-token rotation (web capstone 2.2): every refresh returns a new token; presenting an old one again is
    // treated as theft and revokes the whole token family, so even the newest token stops working.
    const refreshCookie = (res: request.Response) => {
      const raw = ([] as string[]).concat(res.headers["set-cookie"] ?? []).find((c) => c.startsWith("ac_rt="));
      return raw?.slice("ac_rt=".length).split(";")[0] ?? "";
    };
    const refresh = (token: string) => request(app).post("/api/v1/auth/refresh").set("Cookie", `ac_rt=${token}`);
    const first = refreshCookie(await request(app).post("/api/v1/auth/login").send({ email, password }));
    expect(first).not.toBe("");
    const rotated = await refresh(first);
    expect(rotated.status).toBe(200);
    const second = refreshCookie(rotated);
    expect(second).not.toBe("");
    expect(second).not.toBe(first);
    expect((await refresh(first)).status).toBe(401); // reuse of the old token
    expect((await refresh(second)).status).toBe(401); // the whole family is revoked

    // Log-out ends the session; /auth/session answers guests quietly.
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
