// Before the e2e run: apply the migrations and load the demo seed (both do nothing when already done) on the database
// the app uses. Refuses anything but a local database, so the tests can never write to the live one.
import "dotenv/config";
import { execSync } from "node:child_process";

export default function setup() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example).");
  const host = new URL(url).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") throw new Error(`E2E tests only use a local database, not ${host}.`);
  const env: NodeJS.ProcessEnv = { ...process.env, DIRECT_URL: process.env.DIRECT_URL ?? url };
  execSync("npx prisma migrate deploy", { env, stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "inherit" });
}
