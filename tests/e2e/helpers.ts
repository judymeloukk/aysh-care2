// Shared helpers for the e2e tests: demo accounts from prisma/seed.ts, saved log-ins and API calls with the Origin
// header the server's CSRF check expects.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { APIRequestContext, Page } from "@playwright/test";

export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "AyshDemo2026";
export const ACCOUNTS = {
  customer: "customer@ayshcare.test",
  pharmacist: "pharmacist@ayshcare.test",
  admin: "admin@ayshcare.test",
} as const;
export type RoleName = keyof typeof ACCOUNTS;

/** Where the setup project saves each role's cookies. */
export const authFile = (role: RoleName) => path.join("test-results", ".auth", `${role}.json`);

const origin = () => process.env.E2E_BASE_URL ?? "http://localhost:3000";

/** A state-changing API call from the page's own session. */
export async function apiCall(request: APIRequestContext, method: "POST" | "DELETE" | "PATCH", url: string, data?: unknown) {
  const res = await request.fetch(`/api/v1${url}`, { method, data, headers: { origin: origin() } });
  if (!res.ok()) throw new Error(`${method} ${url} failed: ${res.status()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}

/** Empties the logged-in customer's cart. */
export async function emptyCart(page: Page) {
  const cart = await (await page.request.get("/api/v1/cart")).json();
  for (const line of cart.lines ?? []) await apiCall(page.request, "DELETE", `/cart/items/${line.productId}`);
}

/** A product that needs no prescription and is well in stock, picked at run time. */
export async function plainProduct(page: Page): Promise<{ id: number; name: string }> {
  const list = await (await page.request.get("/api/v1/products?pageSize=50")).json();
  const p = list.items.find((x: { requiresPrescription: boolean; availability?: { level: string } }) => !x.requiresPrescription && x.availability?.level === "in");
  if (!p) throw new Error("No in-stock product without a prescription in the catalogue.");
  return { id: p.id, name: p.name };
}

/** Waits for the e-mail to `to` in the server's outbox (NOTIFIER=outbox) and returns its text. */
export async function waitForEmail(to: string, timeoutMs = 20_000): Promise<string> {
  const folder = path.join(process.cwd(), "var", "outbox");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const files = readdirSync(folder)
        .map((f) => path.join(folder, f))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
        .slice(0, 30);
      for (const f of files) {
        const text = readFileSync(f, "utf8");
        if (text.includes(`To: ${to}`)) return text;
      }
    } catch {
      // the folder appears with the first e-mail
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No e-mail to ${to} in ${folder}.`);
}
