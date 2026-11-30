import { test, expect, request as pwRequest } from "@playwright/test";
import { createHmac } from "node:crypto";
import { firstProduct } from "./helpers";

/**
 * Telegram integration against the running app. Requires TELEGRAM_BOT_TOKEN / TELEGRAM_WEBHOOK_SECRET in the
 * test process environment — the SAME values the server uses (set by playwright.config for its webServer, or
 * read from .env.development.local when PW_BASE_URL points at `next dev`). Skipped otherwise.
 */
const TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const SECRET = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
test.skip(!TOKEN || !SECRET, "Telegram test credentials not configured");

function initData(user: object, ageSeconds = 30) {
  const f: Record<string, string> = { auth_date: String(Math.floor(Date.now() / 1000) - ageSeconds), query_id: "AAE2E", user: JSON.stringify(user) };
  const dcs = Object.entries(f).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const key = createHmac("sha256", "WebAppData").update(TOKEN).digest();
  const p = new URLSearchParams(f);
  p.set("hash", createHmac("sha256", key).update(dcs).digest("hex"));
  return p.toString();
}

test.describe("Telegram Mini App & bot", () => {
  test("verified initData signs in; forged or expired data is rejected", async ({ request }) => {
    const id = 880000000 + Math.floor(Math.random() * 99999);
    const ok = await request.post("/api/telegram/auth", { data: { initData: initData({ id, first_name: "E2E", username: "e2e_user" }) } });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).user.telegramOnly).toBe(true);
    const forged = initData({ id, first_name: "E2E" }).replace("E2E", "Admin");
    expect((await request.post("/api/telegram/auth", { data: { initData: forged } })).status()).toBe(401);
    expect((await request.post("/api/telegram/auth", { data: { initData: initData({ id, first_name: "E2E" }, 3 * 86400) } })).status()).toBe(401);
    // Client-supplied user objects are not accepted at all.
    expect((await request.post("/api/telegram/auth", { data: { user: { id } } })).status()).toBe(422);
  });

  test("cart is shared: added in the Mini App session, visible to the same account on web", async ({ baseURL }) => {
    const id = 881000000 + Math.floor(Math.random() * 99999);
    const tg = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL! } });
    expect((await tg.post("/api/telegram/auth", { data: { initData: initData({ id, first_name: "Shared" }) } })).ok()).toBeTruthy();
    const p = await firstProduct(tg);
    await tg.post("/api/cart/items", { data: { productId: p.id, quantity: 2 } });
    // Re-authenticate in a fresh context (another device) with the same verified identity.
    const web = await pwRequest.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL! } });
    await web.post("/api/telegram/auth", { data: { initData: initData({ id, first_name: "Shared" }) } });
    const cart = await (await web.get("/api/cart")).json();
    expect(cart.items.find((i: { productId: string }) => i.productId === p.id)?.quantity).toBe(2);
    await tg.dispose();
    await web.dispose();
  });

  test("webhook: secret required, structure validated, duplicates ignored", async ({ request }) => {
    const update = { update_id: 900000000 + Math.floor(Math.random() * 99999), message: { message_id: 1, chat: { id: 882000001, type: "private" }, from: { id: 882000001, first_name: "Bot" }, text: "/help" } };
    expect((await request.post("/api/telegram/webhook", { data: update })).status()).toBe(401);
    expect((await request.post("/api/telegram/webhook", { data: update, headers: { "x-telegram-bot-api-secret-token": "x".repeat(SECRET.length) } })).status()).toBe(401);
    const h = { "x-telegram-bot-api-secret-token": SECRET };
    expect((await request.post("/api/telegram/webhook", { data: { nope: true }, headers: h })).status()).toBe(400);
    expect(await (await request.post("/api/telegram/webhook", { data: update, headers: h })).json()).toMatchObject({ ok: true, status: "processed" });
    expect(await (await request.post("/api/telegram/webhook", { data: update, headers: h })).json()).toMatchObject({ ok: true, status: "duplicate" });
  });

  test("Mini App screens render on a phone without horizontal overflow", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    for (const path of ["/tg", "/tg/catalog", "/tg/categories", "/tg/cart", "/tg/profile"]) {
      const res = await page.goto(`${baseURL}${path}`);
      expect(res?.status(), path).toBe(200);
      await expect(page.getByRole("navigation", { name: "Mini App" })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(1);
    }
    await ctx.close();
  });
});
