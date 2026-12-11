// Logs in once per role and saves the cookies, so the flows below start logged in (and stay under the log-in limit).
import { expect, test as setup } from "@playwright/test";
import { ACCOUNTS, DEMO_PASSWORD, authFile, type RoleName } from "./helpers";

for (const role of Object.keys(ACCOUNTS) as RoleName[]) {
  setup(`log in as ${role}`, async ({ request, baseURL }) => {
    const res = await request.post("/api/v1/auth/login", { data: { email: ACCOUNTS[role], password: DEMO_PASSWORD }, headers: { origin: baseURL! } });
    expect(res.status(), await res.text()).toBe(200);
    await request.storageState({ path: authFile(role) });
  });
}
