# NEXORA — Shopping Beyond Ordinary

An interactive 3D **demonstration** marketplace built around *Living Commerce*: a cinematic Three.js hero, editorial
layouts, and the **NEXORA Living Stickmen** — tiny articulated figures that notice your cursor, climb onto buttons,
carry parcels to the cart and celebrate your checkout.

> **DEMONSTRATION MODE — No real payments or deliveries are processed.** There is no field for card numbers, CVV or
> bank credentials anywhere in the app. Product data is sample data from public APIs (DummyJSON, Fake Store API), not a
> verified merchant inventory. Demo mode is enforced in code and cannot be switched off from the admin panel.

## One marketplace, three interfaces

| Interface | URL | Notes |
| --- | --- | --- |
| Web marketplace | `/` | Full desktop + mobile web store |
| Telegram Mini App | `/tg` (launched from the bot) | Mobile-first UI, verified Telegram sign-in, native MainButton/BackButton/haptics |
| Administration | `/admin` | Includes the **Telegram Control Center** (`/admin/telegram`) and **System health** (`/admin/health`) |
| Telegram bot | webhook `/api/telegram/webhook` | `/start /shop /catalog /cart /orders /profile /help /support /about`, order notifications |

All three share one PostgreSQL database (Neon), one catalog, one account system and the same server-side business
logic: a cart filled in Telegram is the cart on the website, and a demo order placed in the Mini App appears in the
web account and the admin panel.

Hosting: **Cloudflare Workers** via OpenNext, Neon through **Hyperdrive**, hourly **Cron Trigger**, CI/CD with
**GitHub Actions**. See `docs/DEPLOYMENT.md` and `docs/TELEGRAM_SETUP.md`.

## Stack

Next.js 16 (App Router, Turbopack) on Cloudflare Workers (OpenNext) · Hyperdrive · Telegram Mini Apps SDK + Bot API (webhook) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Three.js / React Three Fiber /
Drei · GSAP + ScrollTrigger · Motion · Lenis · Zustand · TanStack Query · PostgreSQL + Prisma 6 · Zod · Recharts ·
Lucide · Sonner · Vitest · Playwright · pnpm.

## Quick start (local)

Requirements: Node 20+ (tested on 24), pnpm 10. No Docker or system PostgreSQL needed.

```bash
pnpm install
cp .env.example .env          # then set ADMIN_INITIAL_PASSWORD (see below)
pnpm db:local                 # terminal 1: embedded PostgreSQL 17 on :5433 (keeps running)
pnpm db:deploy                # apply migrations
pnpm db:seed                  # roles, admin, CMS defaults, promo codes, catalog sync, flagged example data
pnpm dev                      # http://localhost:3000
```

On Windows PowerShell with script execution disabled, call `pnpm.cmd` instead of `pnpm`.

### Accounts

| Who | How |
| --- | --- |
| Super Admin | `/admin/login` — email from `ADMIN_EMAIL` (default `admin@nexora.demo`), password from `ADMIN_INITIAL_PASSWORD`. For local demonstration only, the development password from the project brief may be used (it is not stored in this repository); the seed **refuses** it when `NODE_ENV=production`. The password is hashed (scrypt) before it is stored and never reaches frontend code. |
| Customer | Register at `/register`, or shop as a guest. |

### Seeded promo codes

`NEXORA10` (10% off) · `WELCOME20` (20% off over $50) · `FREESHIP` (free demo shipping) · `DEMO50` ($50 off over $200) ·
`GLOW15` (15% off Beauty & Fragrances). All are validated only on the server.

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` / `build` / `start` | Next.js dev server / production build / production server |
| `pnpm db:local` | Embedded PostgreSQL (UTF-8, UTC) in `./.local-db`, port 5433 |
| `pnpm db:deploy` · `db:migrate` · `db:seed` · `db:reset` | Prisma migrations and seed |
| `pnpm catalog:snapshot` | Refresh `data/fallback-catalog.json` from the live providers |
| `pnpm typecheck` · `lint` | `tsc --noEmit` · ESLint (Next + React Compiler rules) |
| `pnpm test` | Vitest unit + DB integration tests (needs `pnpm test:db:prepare` once) |
| `pnpm test:e2e` | Playwright E2E against the production build on an isolated DB (needs `pnpm build` and `pnpm test:e2e:prepare`) |
| `pnpm test:all` | typecheck → lint → unit → build → e2e |

Test databases: `nexora_test` (integration, wiped by the tests) and `nexora_e2e` (created and seeded by
`test:e2e:prepare`). Development data in `nexora` is never touched by tests.

## Legacy: deploying to Vercel + Neon (Cloudflare Workers is now primary — see docs/DEPLOYMENT.md)

1. **Neon**: create a project and database. Copy the *pooled* connection string into `DATABASE_URL` (append
   `?sslmode=require&pgbouncer=true&connection_limit=1`) and the *direct* string into `DIRECT_URL`
   (`?sslmode=require`).
2. **Vercel**: import the repository. Framework is detected; `vercel.json` sets the build command to
   `pnpm vercel-build` (= `prisma generate && prisma migrate deploy && next build`) and a cron for catalog sync.
3. **Environment variables** (Production + Preview):
   - `DATABASE_URL`, `DIRECT_URL` — from Neon
   - `AUTH_URL` — your deployment URL, e.g. `https://nexora.vercel.app` (used for metadata, sitemap and robots)
   - `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` — a **new, strong** password (the documented dev password is rejected)
   - `CRON_SECRET` — random string; Vercel Cron sends it as a bearer token to `/api/cron/sync`
   - `AUTH_SECRET` — accepted for compatibility; sessions are opaque random tokens stored as SHA-256 hashes, so no
     signing secret is required
   - `DEMO_MODE=true` — informational; demo mode is permanently enforced
4. **Deploy**, then seed once from your machine against Neon:
   ```bash
   DATABASE_URL="<neon direct url>" DIRECT_URL="<neon direct url>" ADMIN_INITIAL_PASSWORD="<strong>" NODE_ENV=production pnpm db:seed
   ```
   The seed is idempotent: it never overwrites an existing admin's password or published CMS content.
5. Sign in at `/admin/login`, change the password under **Settings**, and check **Integrations** for sync status.

If the provider APIs are unreachable during seed, the bundled snapshot in `data/fallback-catalog.json` is imported so
the store is never empty; the next successful sync updates those rows in place.

## Feature map

- **Storefront**: cinematic WebGL hero (procedural light-formers, no HDR downloads, adaptive DPR, pauses off-screen,
  SVG fallback without WebGL/low-power/reduced motion) · bento category showcase computed from imported products ·
  drag-to-scroll trending rail · pinned editorial collection with ScrollTrigger · live interactive stage · deals.
- **Catalog**: URL-synchronised filters (category, brand, discounted price range, rating, discount, stock), sorting,
  grid/list, infinite "load more", active-filter chips, keyboard-navigable command-bar search with suggestions,
  recently viewed, recommendations, comparison (up to 4), wishlist (guest → account merge on sign-in).
- **Product page**: hover-zoom + fullscreen + swipe gallery, a reusable 3D viewer (orbit/zoom/reset/fullscreen/lighting
  presets/loading progress, optional GLB/GLTF; otherwise a clearly labelled *conceptual* presentation), specs, review
  distribution, related products, share, demo delivery estimate.
- **Cart & checkout**: drawer + page, server-computed decimal-safe totals, promo codes, free-shipping progress,
  complementary products, 5-step demo checkout with generated fictional customer and a demo card that has no number
  field, idempotent order creation in a serializable transaction, watermarked receipts (view + download), success
  timeline and celebration.
- **Accounts**: scrypt passwords, opaque hashed sessions in httpOnly SameSite cookies, rate-limited login/registration,
  dashboard (overview, statistics, orders + tracking, wishlist, achievements, notifications, settings, demo addresses,
  appearance/language/currency/motion/stickmen preferences, password change).
- **NEXORA XP**: optional levels and achievements, granted once per action, no monetary value, never required to buy.
- **Admin `/admin`**: separate 8-hour admin session, server-side RBAC (5 roles, 12 permissions), audit log of every
  privileged action, dashboard & analytics (date ranges incl. custom; seeded examples flagged and excludable), product
  CRUD with sync-override locking, duplicate, bulk actions, preview; categories, brands; orders (status workflow,
  CSV export with formula-injection guard, receipts, timelines); users (roles, suspend/restore, XP, achievements,
  activity; last Super Admin protected); promotions and timed banners; visual CMS with draft → live preview → publish;
  **Living World Control** with a contained live engine preview and FSM readout; API management (allow-listed
  providers, manual/auto sync, history, error log); settings (password, sessions, demo exchange rates, permission
  matrix).
- **i18n**: English, Russian, Uzbek UI; USD/UZS/EUR display at configurable demo rates (labelled as such).

See `docs/ARCHITECTURE.md` for structure and key decisions, `docs/DEPLOYMENT.md` for Cloudflare/Neon/CI,
`docs/TELEGRAM_SETUP.md` for BotFather, `CONTRIBUTING.md` for the workflow, and `PROGRESS.md` for phase status.
