// End-to-end tests (web capstone 2.6: automated testing with Playwright). They drive a real browser through the main
// flows of each role against a running app and a seeded database.
//
// Locally: start the database and the app (npm run db:start, npm run dev), then npm run test:e2e. The tests reuse the
// app on http://localhost:3000 and the installed Google Chrome, so no browser is downloaded.
// CI: the workflow builds the app, Playwright starts it with npm start and uses its own Chromium.
//
// Never point E2E_BASE_URL at the live site: the tests create users, orders and categories.
import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
if (!/^http:\/\/localhost(:\d+)?$/.test(baseURL)) throw new Error(`E2E tests only run against a local app, not ${baseURL}.`);
const ci = !!process.env.CI;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  fullyParallel: false,
  workers: 1, // the flows share the demo accounts and the log-in rate limit
  retries: ci ? 2 : 0,
  reporter: ci ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL,
    trace: "on-first-retry",
    ...(ci ? {} : { channel: "chrome" }),
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...(ci ? {} : { channel: "chrome" }) }, dependencies: ["setup"] },
  ],
  webServer: {
    command: "npm start",
    // The registration test reads the verification e-mail from the outbox, so new accounts must wait for it.
    env: { AUTO_VERIFY_EMAIL: "off" },
    url: `${baseURL}/api/health`,
    reuseExistingServer: !ci,
    timeout: 180_000,
  },
});
