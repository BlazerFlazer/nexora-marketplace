import { test, expect } from "@playwright/test";
import { firstProduct } from "./helpers";

test.describe("mobile", () => {
  for (const path of ["/", "/marketplace", "/cart", "/checkout", "/login"]) {
    test(`no horizontal overflow on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test("bottom navigation and filter bottom sheet", async ({ page }) => {
    await page.goto("/marketplace");
    const nav = page.getByRole("navigation", { name: "Mobile" });
    await expect(nav).toBeVisible();
    await page.getByRole("button", { name: /Filters/ }).click();
    await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Smartphones" }).click();
    await expect(page).toHaveURL(/category=smartphones/);
  });

  test("product page swipe gallery and add to cart", async ({ page, request }) => {
    const p = await firstProduct(request);
    await page.goto(`/product/${p.slug}`);
    await expect(page.getByRole("button", { name: /Open image 1 fullscreen/ })).toBeVisible();
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await expect(page.getByTestId("cart-count").last()).toHaveText("1");
  });
});
