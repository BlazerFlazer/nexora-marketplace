# NEXORA — progress

Last updated: 2026-11-27.

| Phase | Status | Notes |
| --- | --- | --- |
| 1 Architecture, dependencies, init | Done | Next 16.4 / React 19.3 / TS 5.9 strict / Tailwind 4 / pnpm 10; embedded Postgres for local dev |
| 2 Database, auth, security | Done | 38-model Prisma schema, 3 migrations; scrypt + opaque hashed sessions; RBAC; CSRF; DB-backed rate limits; audit log |
| 3 Design system & core UI | Done | Living Commerce tokens (dark default + light), Space Grotesk/Manrope, magnetic multi-state buttons, dialogs/sheets |
| 4 Homepage & Three.js | Done | 3D hero with SVG fallback, bento categories, drag rail, pinned editorial collection, live stage, deals |
| 5 Living Stickman engine | Done | Canvas FSM engine (11 states), proximity/climb/point, cart courier, checkout crew, wishlist, search, night lamp, discount tags, idle/sleep, poke; SVG vignettes |
| 6 Product API integration | Done | DummyJSON + Fake Store, Zod validation, normalization, retries/timeouts, dedupe, override locking, logs, fallback snapshot, cron |
| 7 Catalog & search | Done | URL-synced filters/sort, facets, grid/list, load more, command-bar search, recently viewed, compare |
| 8 Product pages & 3D viewer | Done | Zoom/fullscreen/swipe gallery; reusable viewer (orbit, zoom, reset, fullscreen, presets, progress, GLB) |
| 9 Cart & demo checkout | Done | Server-side pricing, promos, idempotent serializable order creation, watermarked receipts |
| 10 Dashboard & gamification | Done | Account overview/stats/orders/tracking/wishlist/achievements/notifications/settings; NEXORA XP |
| 11 Admin panel | Done | Dashboard/analytics, products, categories, brands, orders, users, promotions, logs, settings |
| 12 Visual CMS & Living World Control | Done | Draft → live iframe preview → publish; stickman control with contained live preview + FSM readout |
| 13 i18n & responsiveness | Done | en/ru/uz UI dictionaries; USD/UZS/EUR demo rates; mobile bottom nav, sheets, swipe gallery |
| 14 Performance, security, a11y | Done | Dynamic 3D imports, DPR caps, off-screen pausing, reduced motion, skip link, focus traps, labelled controls |
| 15 Tests & deployment prep | Done | 48 Vitest tests, 29 Playwright E2E tests (desktop + mobile), lint/typecheck clean, production build, Vercel config, README |

## Verification (last run)

- `pnpm typecheck` — clean · `pnpm lint` — 0 problems
- `pnpm test` — 48/48 (pricing, promos, catalog normalization/retry/timeout, auth/RBAC, schemas, XP, i18n, and DB
  integration: sync override locking, finalPrice trigger, dedupe, Super Admin protection, order workflow, idempotency)
- `pnpm test:e2e` — 29/29 on the production build (storefront, filters, search, product, wishlist/compare, 404, SEO,
  full 5-step checkout with promo, server-side pricing, idempotent double submit, IDOR, CSRF, rate limiting, admin UI
  login, order status → customer notification, CSV, product CRUD/duplicate/bulk, CMS draft vs publish, Living World
  validation, integrations failure path, last Super Admin; mobile overflow on 5 pages, bottom nav, filter sheet,
  swipe gallery)
- Screenshots reviewed at 1440×900 and Pixel 7 (home, sections, marketplace, product, checkout, admin dashboard,
  Living World Control).

## Bugs found and fixed during QA

1. Product 3D texture used image quality 80; Next 16 only allows `[75]` by default → 400 and a crashed page. Fixed and
   wrapped all WebGL scenes in an error boundary with fallbacks.
2. WebGL capability probe leaked a context on each call (browsers cap live contexts) → cached + released.
3. "Price: low to high" sorted by list price, not the discounted price shown → `finalPrice` column maintained by trigger.
4. Unknown product URLs returned HTTP 200 because a group-level `loading.tsx` forced streaming → removed.
5. Rate-limit windows were 5 hours long on a UTC+5 host (JS Date params shifted into UTC columns); the analytics daily
   series had the same skew → DB session pinned to UTC and limiter math moved into SQL.
6. Admin password field's accessible name included its show/hide button → label restructured.

## Known limits (honest)

- Product UI text is translated; product names/descriptions come from the English sample APIs and are not translated.
- Product images are configured by URL (allow-listed hosts) — there is no binary upload/storage service.
- No authentic manufacturer 3D models ship with the sample catalog, so the viewer shows the labelled conceptual
  presentation unless an admin attaches a GLB/GLTF.
- Stickman motion and the hero scene were verified visually in headless Chromium screenshots and the dev browser;
  frame-rate on very weak GPUs relies on the adaptive DPR and the low-power fallback rather than measured profiling.
- Deployment to Vercel/Neon is prepared and documented but was not performed from this environment (needs your
  accounts and secrets).

---

# Telegram Mini App + Cloudflare + GitHub (started 2026-11-30)

| Phase | Status | Notes |
| --- | --- | --- |
| 1 Inspect project | Done | Next 16.4 / Prisma 6.19 / Neon; Vercel deploy live; GitHub (BlazerFlazer) and Wrangler (OAuth) authenticated |
| 2 Architecture audit | Done | OpenNext 1.20 supports Next ≥16.4.5; Prisma → pg adapter + Hyperdrive; proxy.ts removed; Workers Free = 10 ms CPU (SSR may need Paid) |
| 3 Mini App | Done | `/tg`: home, catalog, worlds, saved, cart, checkout, profile, order tracking; official SDK; MainButton/BackButton/haptics/safe areas/deep links/share; browser fallback |
| 4 Telegram auth | Done | Raw initData only, official HMAC verification, auth_date ≤ 24 h, link/merge (no duplicates), SameSite=None+Partitioned session |
| 5 Bot + webhook | Done | 9 commands, secret_token, Zod validation, idempotent by update_id, consent (/start) required to message |
| 6 Marketplace link | Done | Shared API/DB; order confirmation + status messages; admin alerts (orders, users, cancellations, errors, sync failures) |
| 7 Control Center | Done | `/admin/telegram` + `/admin/health`; self-only test alerts; no bulk messaging |
| 8 Workers + Postgres | Done (config) | `wrangler.jsonc`, custom worker with Cron Trigger, Hyperdrive `nexora-db` created |
| 9 GitHub | Done | Private repo BlazerFlazer/nexora-marketplace; main + feat branch pushed; PR #1 |
| 10 CI/CD | Done | `.github/workflows/ci.yml`; `production` environment (main only); DATABASE_URL secret + CLOUDFLARE_ACCOUNT_ID variable set |
| 11 Tests | Done | vitest 61/61; Playwright Telegram 4/4; typecheck + lint clean |
| 12 Deploy to Cloudflare | Done | https://nexora.oabdulazizov11.workers.dev — CI (Linux) build artifact deployed with Wrangler; secrets AUTH_SECRET, CRON_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET set; Telegram migration applied to Neon |
| 13 Verify production | Done | /api/health 200 (Hyperdrive → Neon ~200 ms); /, /tg, /marketplace 200; bot @nexoraplacebot: setWebhook, commands, menu button, descriptions applied; webhook GET reports token + secret configured |
| 14 Guides | Done | docs/DEPLOYMENT.md, docs/TELEGRAM_SETUP.md, CONTRIBUTING.md, .env.example |

## Needs from the owner

- `CLOUDFLARE_API_TOKEN` as a GitHub `production` secret so merges to `main` deploy automatically (until then: download the CI `open-next` artifact and `wrangler deploy`; the artifact has CI absolute paths that must be rewritten to the local checkout first).
- Send `/start` to @nexoraplacebot, and link your admin Telegram in `/admin/telegram` to receive admin alerts.
- Optional: custom domain on Cloudflare, then update `AUTH_URL` and re-apply the webhook.
- Consider Workers Paid if pages hit the 10 ms CPU limit (error 1102).
