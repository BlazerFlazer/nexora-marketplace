// Creates (if needed), migrates and seeds the isolated E2E database `nexora_e2e`.
// Usage: pnpm test:e2e:prepare   (requires `pnpm db:local` running, or E2E_DATABASE_URL)
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const target = process.env.E2E_DATABASE_URL ?? "postgresql://nexora:nexora@localhost:5433/nexora_e2e";
const url = new URL(target);
const dbName = url.pathname.slice(1);
const admin = new URL(target);
admin.pathname = "/postgres";

const pg = new PrismaClient({ datasourceUrl: admin.toString() });
const exists = await pg.$queryRawUnsafe(`SELECT 1 FROM pg_database WHERE datname = '${dbName.replace(/'/g, "")}'`);
if (!Array.isArray(exists) || exists.length === 0) {
  await pg.$executeRawUnsafe(`CREATE DATABASE "${dbName.replace(/"/g, "")}"`);
  console.log(`Created database ${dbName}`);
}
await pg.$disconnect();

const env = { ...process.env, DATABASE_URL: target, DIRECT_URL: target };
execSync("pnpm exec prisma migrate deploy", { stdio: "inherit", env });
execSync("pnpm exec tsx prisma/seed.ts", { stdio: "inherit", env });
