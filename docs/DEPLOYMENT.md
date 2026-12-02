# Deployment — Cloudflare Workers + Neon

## Architecture

```
            ┌───────────────────────────── Cloudflare Worker "nexora" ─────────────────────────────┐
Browser ───▶│  OpenNext Next.js 16 handler                                                          │
Telegram ──▶│   • /            web marketplace        • /tg/*      Telegram Mini App               │
 Mini App   │   • /admin/*     administration         • /api/*     shared API & business logic     │
Telegram ──▶│   • /api/telegram/webhook  (secret_token, idempotent by update_id)                   │
 Bot API    │  scheduled()  ← Cron Trigger "17 * * * *" → /api/cron/sync (lock, sync, housekeeping)│
            │  Static assets (Workers Static Assets) · IMAGES binding (Next image optimisation)    │
            └──────────────┬────────────────────────────────────────────────────────────────────────┘
                           │ HYPERDRIVE binding (pooling, query cache disabled)
                           ▼
                     Neon PostgreSQL  ◀── prisma migrate deploy (direct URL, CI)
```

One database, one product catalog, one set of business rules for all three interfaces.

## Configuration

| Name | Where | Secret? | Purpose |
| --- | --- | --- | --- |
| `HYPERDRIVE` | `wrangler.jsonc` binding | no (id) | Neon connection via Hyperdrive (`nexora-db`, caching disabled) |
| `AUTH_URL` | `wrangler.jsonc` vars | no | Public base URL — Mini App URL, webhook URL, metadata |
| `TELEGRAM_BOT_USERNAME` | `wrangler.jsonc` vars | no | Deep links / share links |
| `ADMIN_EMAIL`, `DEMO_MODE`, `PRODUCT_API_URL`, `SECONDARY_PRODUCT_API_URL` | vars | no | informational |
| `AUTH_SECRET` | `wrangler secret put` | yes | Reserved (sessions are opaque hashed tokens) |
| `CRON_SECRET` | `wrangler secret put` | yes | Authenticates the scheduled job route |
| `TELEGRAM_BOT_TOKEN` | `wrangler secret put` | yes | Bot API + initData verification |
| `TELEGRAM_WEBHOOK_SECRET` | `wrangler secret put` | yes | `X-Telegram-Bot-Api-Secret-Token` check |
| `CLOUDFLARE_API_TOKEN` | GitHub secret | yes | CI deploys (Workers Scripts:Edit, Account:Read) |
| `DATABASE_URL` | GitHub secret (env `production`) | yes | Neon **direct** URL for `prisma migrate deploy` in CI |
| `CLOUDFLARE_ACCOUNT_ID`, `PUBLIC_URL` | GitHub variables | no | CI deploy target & smoke test |

## First deployment

1. **Hyperdrive** (done once):
   `npx wrangler hyperdrive create nexora-db --connection-string="<NEON_DIRECT_URL>" --caching-disabled`
   and put the returned id in `wrangler.jsonc`.
2. **Secrets**:
   ```bash
   npx wrangler secret put CRON_SECRET        # random 32+ chars
   npx wrangler secret put AUTH_SECRET        # random 32+ chars
   pnpm telegram:secrets                      # bot token + generated webhook secret
   ```
3. **Database**: `DATABASE_URL=<NEON_DIRECT_URL> DIRECT_URL=<NEON_DIRECT_URL> pnpm db:deploy`, then seed once with a
   strong admin password: `... ADMIN_INITIAL_PASSWORD=<strong> NODE_ENV=production pnpm db:seed`.
4. **Build + deploy**: `pnpm cf:build && pnpm cf:deploy` (Linux/macOS/WSL). On Windows without Developer Mode,
   OpenNext's bundling step can't create symlinks — build in CI (below) or WSL.
5. Set `AUTH_URL` to the printed `https://nexora.<subdomain>.workers.dev` (or custom domain), redeploy, then follow
   `docs/TELEGRAM_SETUP.md`.

## CI/CD (GitHub Actions — `.github/workflows/ci.yml`)

- Every PR and push to `main`: install → migrations on a throwaway Postgres service → typecheck → lint → unit +
  integration tests → OpenNext build (artifact `open-next`).
- Push to `main` only (never PRs/forks), environment `production`: download artifact → `prisma migrate deploy` on
  Neon → `wrangler deploy` → `/api/health` smoke test. If `CLOUDFLARE_API_TOKEN` isn't configured the deploy job
  skips with a warning instead of failing.

Required repository setup:
```bash
gh secret set CLOUDFLARE_API_TOKEN --env production     # create at dash.cloudflare.com → My Profile → API Tokens
gh secret set DATABASE_URL --env production             # Neon direct connection string
gh variable set CLOUDFLARE_ACCOUNT_ID --body <account-id>
gh variable set PUBLIC_URL --body <APP_URL>
```
Protect the `production` environment (Settings → Environments → required reviewers / main branch only).

## Custom domain

Workers & Pages → `nexora` → Settings → Domains & Routes → **Add custom domain** (the zone must be on Cloudflare).
Then update `AUTH_URL`, redeploy, and re-apply the Telegram webhook from `/admin/telegram`.

## Operations

- **Logs**: Workers Logs are enabled (`observability`); application logs are structured JSON
  (`{"level","source","message",…}`) and errors are also stored as `SystemEvent` rows shown in `/admin/health`.
- **Health**: public `GET /api/health` (status + DB latency only); full dashboard at `/admin/health`.
- **Cron**: hourly. Takes a DB lock (no overlapping runs), syncs providers whose auto-sync interval elapsed, cleans
  expired sessions, rate-limit rows, old webhook update ids (14 d) and system events (30 d).
- **Outages**: products live in Postgres, so provider outages don't affect the store; failures alert admins in
  Telegram (rate-limited).
- **Plan limits**: Workers Free allows 10 ms CPU per request; server-rendered pages and password hashing can exceed
  it (error 1102). Workers Paid ($5/mo) raises it to 30 s. Telegram sign-in (HMAC) is cheap on either plan.

## Legacy Vercel deployment

`vercel.json` remains so the earlier Vercel project keeps working against the same Neon database. Cloudflare is
the primary target; disable the Vercel project once the Worker is live.
