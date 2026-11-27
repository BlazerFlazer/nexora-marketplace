// Starts a real PostgreSQL 17 server for local development without Docker or a system install.
// Data lives in ./.local-db. Matches DATABASE_URL in .env.example (port 5433).
// Usage: pnpm db:local   (keep it running in its own terminal)
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";

const dir = path.resolve(".local-db");
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "nexora",
  password: "nexora",
  port: 5433,
  persistent: true,
  // Force UTF-8: on localized Windows initdb otherwise inherits the ANSI codepage (e.g. WIN1251).
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  // Prisma stores UTC; never let the OS time zone leak into the server session.
  postgresFlags: ["-c", "timezone=UTC"],
  onLog: () => {},
});

const fresh = !existsSync(path.join(dir, "PG_VERSION"));
if (fresh) await pg.initialise();
await pg.start();
if (fresh) {
  await pg.createDatabase("nexora");
  await pg.createDatabase("nexora_test");
}
console.log("PostgreSQL ready on postgresql://nexora:nexora@localhost:5433/nexora  (Ctrl+C to stop)");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
