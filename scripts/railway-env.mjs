// Writes .env.railway (git-ignored by the `.env*` rule): the service variables to paste into Railway's
// Variables → Raw Editor. Reads NEON_DATABASE_URL, NEON_DIRECT_URL and CLOUDINARY_URL from .env, and creates new
// production-only secrets (PROD_JWT_SECRET, PROD_FILE_ENCRYPTION_KEY) in .env the first time, so the team keeps a
// copy of the file-encryption key. Prints key names only, never values.
//
//   node scripts/railway-env.mjs
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const ENV = ".env";
const OUT = ".env.railway";

const env = Object.fromEntries(
  readFileSync(ENV, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    }),
);

const created = [];
if (!env.PROD_JWT_SECRET) {
  env.PROD_JWT_SECRET = randomBytes(48).toString("base64url");
  created.push("PROD_JWT_SECRET");
}
if (!env.PROD_FILE_ENCRYPTION_KEY) {
  env.PROD_FILE_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  created.push("PROD_FILE_ENCRYPTION_KEY");
}
if (created.length) {
  appendFileSync(
    ENV,
    `\n# Production secrets for Railway (created by scripts/railway-env.mjs).\n` +
      created.map((k) => `${k}=${env[k]}`).join("\n") +
      "\n",
  );
  console.log(`Created new production secrets in ${ENV}: ${created.join(", ")}`);
}

const need = (key) => {
  if (!env[key]) {
    console.error(`${key} is missing in ${ENV}.`);
    process.exit(1);
  }
  return env[key];
};

const vars = {
  DATABASE_URL: need("NEON_DATABASE_URL"), // Neon pooled: runtime queries
  DIRECT_URL: need("NEON_DIRECT_URL"), // Neon direct: migrations and the job queue
  CLOUDINARY_URL: need("CLOUDINARY_URL"),
  JWT_SECRET: env.PROD_JWT_SECRET,
  FILE_ENCRYPTION_KEY: env.PROD_FILE_ENCRYPTION_KEY,
  STORAGE_DRIVER: "cloudinary",
  NOTIFIER: "outbox",
  IDLE_SLEEP_MINUTES: "5", // go quiet after 5 minutes without visitors so App Sleeping can stop the service
};
writeFileSync(OUT, Object.entries(vars).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
console.log(`Wrote ${OUT} with: ${Object.keys(vars).join(", ")}`);
