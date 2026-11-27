// Captures review screenshots of key pages (desktop + mobile) from a running server.
// Usage: node scripts/screenshots.mjs [baseURL] [outDir]
import { chromium, devices } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3100";
const out = process.argv[3] ?? "screenshots";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=default", "--enable-gpu"] });
const pages = [
  ["home", "/"],
  ["marketplace", "/marketplace"],
  ["categories", "/categories"],
  ["collections", "/collections"],
  ["product", "/product/huawei-matebook-x-pro-dj80"],
  ["compare", "/compare"],
  ["cart", "/cart"],
  ["checkout", "/checkout"],
  ["login", "/login"],
  ["notfound", "/product/nope"],
];

for (const [label, ctxOpts] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["mobile", devices["Pixel 7"]]]) {
  const ctx = await browser.newContext({ ...ctxOpts, extraHTTPHeaders: { origin: base } });
  const page = await ctx.newPage();
  // give the cart something to render
  const list = await (await ctx.request.get(`${base}/api/products?per=4&stock=1`)).json();
  for (const p of list.items.slice(0, 2)) await ctx.request.post(`${base}/api/cart/items`, { data: { productId: p.id, quantity: 1 } });
  for (const [name, path] of pages) {
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(name === "home" ? 3500 : 1200);
    await page.screenshot({ path: `${out}/${label}-${name}.png`, fullPage: false });
  }
  if (label === "desktop") {
    await page.goto(base + "/", { waitUntil: "networkidle" });
    for (const y of [900, 1800, 2700, 3600, 4500]) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${label}-home-${y}.png` });
    }
  }
  await ctx.close();
}

// admin
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { origin: base } });
await ctx.request.post(`${base}/api/admin/auth/login`, { data: { email: "admin@nexora.demo", password: process.env.ADMIN_INITIAL_PASSWORD ?? "Nexora!Control2026#X7" } });
const page = await ctx.newPage();
for (const [name, path] of [["admin-dashboard", "/admin"], ["admin-products", "/admin/products"], ["admin-orders", "/admin/orders"], ["admin-stickmen", "/admin/stickmen"], ["admin-homepage", "/admin/homepage"], ["admin-integrations", "/admin/integrations"]]) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/${name}.png` });
}
await browser.close();
console.log("saved to", out);
