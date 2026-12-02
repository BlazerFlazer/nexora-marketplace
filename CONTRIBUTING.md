# Contributing to NEXORA

## Setup

```bash
pnpm install
cp .env.example .env            # local values; never commit .env*
pnpm db:local                   # embedded PostgreSQL on :5433 (separate terminal)
pnpm db:deploy && pnpm db:seed
pnpm dev                        # http://localhost:3000  ·  Mini App at /tg
```

`.env.development.local` (gitignored) can hold local-only overrides, including a *test* `TELEGRAM_BOT_TOKEN` so the
Mini App sign-in and webhook can be exercised without a real bot.

## Workflow

- Branch from `main` (`feat/…`, `fix/…`), open a PR. CI must pass: typecheck, lint, unit + integration tests,
  OpenNext build. Production deploys happen only from `main`.
- Commit messages: imperative summary line (≤ 72 chars), body explaining *why*.
- Schema changes: edit `prisma/schema.prisma`, add a migration under `prisma/migrations/` (generate SQL with
  `prisma migrate diff` against the local DB), and never edit applied migrations.

## Rules

- **Demo mode is permanent.** No real payments, card fields, refunds or shipments.
- **Server is the source of truth.** Prices, promos, totals and permissions are computed/enforced on the server.
- **Shared business logic.** Web, Mini App and bot call the same `src/server/*` services and `/api/*` routes —
  don't duplicate logic in Telegram components.
- **Secrets** live in Cloudflare secrets / GitHub secrets only. Don't log tokens, connection strings or PII.
- **Telegram consent.** Only message chats that pressed Start; never add bulk messaging.
- **Workers runtime.** Create DB clients per request (`getDb()`), register background work with
  `runInBackground()` (uses `ctx.waitUntil`), and avoid Node-only APIs (native addons, filesystem writes).

## Tests

```bash
pnpm test:db:prepare   # once: migrate the nexora_test database
pnpm test              # unit + integration
pnpm test:e2e:prepare && pnpm build && pnpm test:e2e
```
