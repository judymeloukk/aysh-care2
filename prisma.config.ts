import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations and seeding use DIRECT_URL when it is set (Neon: the non-pooled connection string);
// the running app uses DATABASE_URL (Neon: the pooled one).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
