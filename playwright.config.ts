import { defineConfig, devices } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";

// Local credentials (e.g. ADMIN_INITIAL_PASSWORD) come from gitignored env files, never from the repo.
for (const f of [".env.development.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = /^(ADMIN_INITIAL_PASSWORD|ADMIN_EMAIL|TELEGRAM_BOT_TOKEN|TELEGRAM_WEBHOOK_SECRET)="?([^"]*)"?$/.exec(line.trim());
    if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2];
  }
}

const PORT = 3100;
// Unique client IP per run so per-IP rate limits from earlier runs don't leak into this one.
const RUN_IP = `198.51.100.${Math.floor(Math.random() * 250) + 1}`;
const E2E_DB = process.env.E2E_DATABASE_URL ?? "postgresql://nexora:nexora@localhost:5433/nexora_e2e";

/**
 * E2E runs against the production build (`pnpm build` first) on an isolated database
 * prepared by `pnpm test:e2e:prepare`.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    // PW_BASE_URL runs the suite against an already running server (e.g. `next dev` on :3000).
    baseURL: process.env.PW_BASE_URL ?? `http://localhost:${PORT}`,
    extraHTTPHeaders: { origin: process.env.PW_BASE_URL ?? `http://localhost:${PORT}`, "x-forwarded-for": RUN_IP },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec/ },
  ],
  webServer: process.env.PW_BASE_URL ? undefined : {
    command: `pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: E2E_DB,
      DIRECT_URL: E2E_DB,
      AUTH_URL: `http://localhost:${PORT}`,
      TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN ?? "",
      TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET ?? "",
    },
  },
});
