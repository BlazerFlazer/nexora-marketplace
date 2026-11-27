import { test, expect } from "@playwright/test";
import { firstProduct, hydrated } from "./helpers";

test.describe("storefront", () => {
  test("home renders the hero, demo notice and 12 categories without console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("FUTURE OF SHOPPING");
    await expect(page.getByText("DEMONSTRATION MODE").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Marketplace" })).toBeVisible();
    for (const name of ["Electronics", "Fashion", "Smartphones", "Gaming", "Fragrances"]) {
      await expect(page.locator(`a[href^="/category/"]`, { hasText: name }).first()).toBeVisible();
    }
    await hydrated(page);
    expect(errors).toEqual([]);
  });

  test("catalog filters are URL-synchronised and clearable", async ({ page }) => {
    await page.goto("/marketplace");
    await hydrated(page);
    await page.getByRole("button", { name: "Smartphones" }).first().click();
    await expect(page).toHaveURL(/category=smartphones/);
    await page.getByLabel("Sort").selectOption("price-asc");
    await expect(page).toHaveURL(/sort=price-asc/);
    const prices = await page.locator("article .font-display.tabular-nums").allTextContents();
    const nums = prices.slice(0, 4).map((p) => Number(p.replace(/[^0-9.]/g, "")));
    expect([...nums].sort((a, b) => a - b)).toEqual(nums);
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page).toHaveURL(/\/marketplace$/);
  });

  test("search suggestions and results", async ({ page, request }) => {
    const s = await (await request.get("/api/search/suggest?q=phone")).json();
    expect(s.products.length).toBeGreaterThan(0);
    await page.goto("/search?q=watch");
    await hydrated(page);
    await expect(page.locator("article").first()).toBeVisible();
    await expect(page.getByText(/products/).first()).toBeVisible();
  });

  test("product page: gallery, specs, demo notice and add to cart", async ({ page, request }) => {
    const p = await firstProduct(request);
    await page.goto(`/product/${p.slug}`);
    await hydrated(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
    await expect(page.getByText("Demo delivery estimate")).toBeVisible();
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await expect(page.getByTestId("cart-count").last()).toHaveText("1");
  });

  test("wishlist and comparison work for guests", async ({ page }) => {
    await page.goto("/marketplace");
    await hydrated(page);
    const cards = page.locator("article");
    await cards.nth(0).getByRole("button", { name: "Wishlist" }).click();
    await cards.nth(0).getByRole("button", { name: "Compare" }).click();
    await cards.nth(1).getByRole("button", { name: "Compare" }).click();
    await page.goto("/compare");
    await expect(page.getByRole("row", { name: /Price/ })).toBeVisible();
    await expect(page.locator("thead th")).toHaveCount(3);
    await page.goto("/wishlist");
    await expect(page.locator("article")).toHaveCount(1);
  });

  test("unknown product shows the stickman 404", async ({ page }) => {
    const res = await page.goto("/product/does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("This page wandered off.")).toBeVisible();
  });

  test("SEO endpoints", async ({ request }) => {
    expect((await request.get("/robots.txt")).ok()).toBeTruthy();
    const sm = await (await request.get("/sitemap.xml")).text();
    expect(sm).toContain("/product/");
  });
});
