/**
 * Local PostgreSQL for development and tests, without Docker (embedded-postgres downloads real PostgreSQL
 * binaries). Starts on port 5433 with its data in .pgdata/ and creates aysh_dev and aysh_test.
 * Run it in its own terminal: npm run db:start. Production uses Neon (managed PostgreSQL).
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const pg = new EmbeddedPostgres({
  databaseDir: ".pgdata",
  user: "aysh",
  password: "aysh-local-only",
  port: 5433,
  persistent: true,
});

async function main() {
  if (!existsSync(".pgdata/PG_VERSION")) await pg.initialise();
  await pg.start();
  const client = pg.getPgClient();
  await client.connect();
  const { rows } = await client.query("SELECT datname FROM pg_database");
  const names = new Set(rows.map((r: { datname: string }) => r.datname));
  for (const db of ["aysh_dev", "aysh_test"]) if (!names.has(db)) await pg.createDatabase(db);
  await client.end();
  console.log("PostgreSQL ready on port 5433 (aysh_dev, aysh_test). Ctrl+C to stop.");
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
