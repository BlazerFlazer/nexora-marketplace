# Architecture & decisions

## Layout

```
prisma/                schema (38 models), migrations (incl. finalPrice trigger, UTC session zone), seed
data/                  fallback-catalog.json — normalized provider snapshot used when APIs are down
scripts/               local-db (embedded Postgres), catalog snapshot, e2e DB prep, screenshot capture
src/
  app/(shop)/          storefront routes (+ account/*) — one layout with providers, header, footer, stickmen
  app/admin/login      admin sign-in (outside the panel layout)
  app/admin/(panel)/   admin routes; layout enforces an admin session server-side
  app/api/             route handlers (public, account, admin/*, cron, receipt, health)
  components/          ui · shop · home · catalog · product · checkout · account · admin · three · motion · providers
  stickmen/            skeleton (pose math + canvas drawing) · engine (FSM, sensors, behaviours) · layer · SVG scenes
  lib/                 pricing · catalog (providers, taxonomy, sync) · auth · config (Zod schemas, CMS reads) · i18n · api · security
  server/              business logic: cart, orders, catalog queries, xp, analytics, admin services, receipts
  store/               Zustand stores (compare, guest wishlist, recently viewed, UI) + typed event bus
  hooks/               TanStack Query hooks (cart, wishlist, promo) and the api() client
  proxy.ts             network boundary only: draft-preview header, admin no-store headers
tests/                 unit · integration (real Postgres) · e2e (Playwright)
```

## Decisions

**Authentication — custom opaque sessions instead of Auth.js.** The app only needs email/password with two separate
scopes (storefront and admin). Random 256-bit tokens live in httpOnly, SameSite=Lax cookies; only their SHA-256 hash
is stored. Revocation is a row delete (suspension, password change, "sign out other sessions"), which JWTs can't do
without a denylist. Passwords use Node's built-in scrypt (N=2^15) — no native addon, works on Vercel. Unknown emails
are verified against a dummy hash to keep timing uniform. Admin sessions are separate cookies with an 8-hour TTL.

**Authorization is always server-side.** Admin pages call `pageAdmin(permission)`; every admin endpoint goes through
`adminRoute(permission, …)` which checks the session, the role's permission, and binds an audit logger. Role changes
use `canAssignRole` (only a Super Admin can grant/revoke Super Admin) and the last active Super Admin cannot be
demoted or suspended. Customer resources are always scoped by owner in the query (IDOR-safe).

**CSRF.** All cookie-authenticated mutations require an `Origin`/`Referer` whose host matches the request host, on top
of SameSite=Lax cookies. Cross-site POSTs get 403 (covered by an E2E test).

**Money.** Prices are `Decimal(12,2)`; all arithmetic uses decimal.js with half-up rounding in `lib/pricing.ts`, a pure
module shared by cart, checkout, seed and tests. Clients never send prices — they send product ids and quantities.
`Product.finalPrice` is denormalized by a Postgres trigger so every write path (sync, admin forms, raw bulk SQL)
keeps the "what customers pay" value consistent for sorting and filtering.

**Orders.** `placeOrder` runs in a SERIALIZABLE transaction: conditional stock decrement per line (no overselling),
atomic promo usage increment with limit check, order + items snapshot + history + simulated payment + promo usage,
cart cleared. A client-generated UUID idempotency key is `@unique`; repeats (including concurrent double-submits)
return the original order.

**Catalog sync.** Only two hard-coded endpoints can be fetched (SSRF guard; admins can toggle and schedule them but
never supply URLs). Requests have timeouts and exponential-backoff retries on network/5xx/429. Payloads are validated
with Zod and normalized into one model; invalid rows are counted, not imported. Cross-provider duplicates are detected
by a brand + sorted-title-token fingerprint. Imported products remember which fields an admin edited
(`overriddenFields`); sync skips those. Every run writes a `SynchronizationLog`; provider health is tracked.

**CMS.** Site configuration is JSON in `SiteConfiguration`, validated by Zod on write *and* read (invalid rows fall back
to defaults instead of breaking the site). Drafts live beside the published value; `?preview=draft` renders the real
storefront with the draft, but only for a request carrying an admin session with `content.manage`.

**Living Stickmen.** One full-viewport canvas (`pointer-events: none`, so they can never intercept clicks) driven by a
single rAF loop with no React renders per frame. Each figure executes a queue of steps (goto/climb/wait/until/do);
the FSM state shown in Living World Control is derived from the active step. Sensors sample cursor position/velocity
and `[data-stickman]` element rects at ~10 Hz and ignore fast sweeps. Behaviours are triggered by DOM proximity or by
a typed event bus (`cart:add`, `wishlist:add`, `checkout:success`, `search:focus`, `theme:night`, …). The loop stops
when the tab is hidden; the engine is not mounted under reduced motion or when the visitor or admin turns it off; on
touch devices taps act as proximity and population is reduced. Contextual states (loading, empty cart, 404, error,
compare, delivery, scroll indicator) are lightweight CSS-animated SVG vignettes.

**3D performance.** Three.js is only loaded on the home hero and the product 3D tab (dynamic imports, `ssr:false`).
Reflections use procedural `Lightformer`s (no HDR fetch). DPR is capped and adapted with `PerformanceMonitor`; the hero
renders `frameloop="never"` when off-screen. A WebGL probe (released immediately) plus a device-tier check choose
between the 3D scene and an SVG composition; an error boundary falls back if a scene fails at runtime.

**Analytics honesty.** Dashboards are computed from `AnalyticsEvent` and `Order` rows. Seed-created example orders,
users and events carry `isSeeded=true`, are labelled in the UI, and can be excluded with one toggle.

**Time zones.** Prisma stores UTC in `timestamp` columns; the database session time zone is pinned to UTC (migration +
local server flag) and the rate limiter computes windows entirely in SQL, so a host in a non-UTC zone can't skew them.

**Next.js 16 notes.** `cacheComponents`/`partialPrefetching` are off (client pages using `useSearchParams` inside
Suspense failed to hydrate with them). Middleware is `proxy.ts`. Image `qualities` default to `[75]` only.
