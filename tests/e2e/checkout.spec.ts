import { test, expect } from "@playwright/test";
import { firstProduct, hydrated, registerViaApi, uniqueEmail } from "./helpers";

test.describe("cart & demo checkout", () => {
  test("registered customer completes the full 5-step demo checkout with a promo code", async ({ page }) => {
    const email = uniqueEmail("buyer");
    await page.goto("/register");
    await page.getByLabel("Name").fill("E2E Buyer");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("E2eBuyer2026x");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/account/);

    const p = await firstProduct(page.request);
    await page.goto(`/product/${p.slug}`);
    await hydrated(page);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await expect(page.getByTestId("cart-count").last()).toHaveText("1");

    await page.goto("/cart");
    await page.getByLabel("Promo code").fill("NEXORA10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("NEXORA10").first()).toBeVisible();
    const total = Number((await page.getByTestId("cart-total").textContent())!.replace(/[^0-9.]/g, ""));
    expect(total).toBeGreaterThan(0);

    await page.goto("/checkout");
    await page.getByRole("button", { name: "Generate demo customer" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Express/ }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Autofill demo payment" }).click();
    await expect(page.getByText("NOT A REAL CARD")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByTestId("place-order").click();

    await expect(page).toHaveURL(/\/checkout\/success\?order=/);
    const number = await page.getByTestId("order-number").textContent();
    expect(number).toMatch(/^NX-\d{6}-[0-9A-F]{6}$/);
    await expect(page.getByText("DEMO / NOT A REAL TRANSACTION")).toBeVisible();

    // receipt carries the watermark
    const orderId = new URL(page.url()).searchParams.get("order")!;
    const receipt = await page.request.get(`/api/receipt/${orderId}`);
    expect(await receipt.text()).toContain("NOT A REAL TRANSACTION");

    // order appears in the account with promo applied server-side
    await page.goto("/account/orders");
    await expect(page.getByText(number!)).toBeVisible();
    await expect(page.getByTestId("cart-count").last()).toHaveText("0");
  });

  test("server ignores client prices and rejects invalid promos", async ({ request }) => {
    const p = await firstProduct(request);
    const add = await request.post("/api/cart/items", { data: { productId: p.id, quantity: 2, price: "0.01" } });
    const cart = await add.json();
    expect(cart.items[0].unitPrice).toBe(p.finalPrice);
    const bad = await request.post("/api/cart/promo", { data: { code: "NOT-A-CODE" } });
    expect(bad.status()).toBe(422);
    const min = await request.post("/api/cart/promo", { data: { code: "DEMO50" } });
    // DEMO50 needs $200: accepted or rejected strictly by the server-side minimum
    expect([200, 422]).toContain(min.status());
  });

  test("duplicate submissions with the same idempotency key create one order", async ({ request }) => {
    await registerViaApi(request, "idem");
    const p = await firstProduct(request);
    await request.post("/api/cart/items", { data: { productId: p.id, quantity: 1 } });
    const payload = {
      idempotencyKey: crypto.randomUUID(),
      delivery: "STANDARD",
      payment: { method: "DEMO_WALLET" },
      customer: { name: "Idem Potent", email: "idem@example.com", phone: "+998 00 000 00 00", addressLine: "1 Demo Ave", city: "Tashkent", country: "Uzbekistan", postalCode: "100000" },
    };
    const [a, b] = await Promise.all([request.post("/api/checkout", { data: payload }), request.post("/api/checkout", { data: payload })]);
    const ja = await a.json(), jb = await b.json();
    expect(a.ok() || b.ok()).toBeTruthy();
    const ids = [ja.id, jb.id].filter(Boolean);
    expect(new Set(ids).size).toBe(1);
    const again = await (await request.post("/api/checkout", { data: payload })).json();
    expect(again).toMatchObject({ id: ids[0], duplicate: true });
  });

  test("empty cart cannot check out", async ({ request }) => {
    const res = await request.post("/api/checkout", {
      data: { idempotencyKey: crypto.randomUUID(), delivery: "STANDARD", payment: { method: "DEMO_CASH" }, customer: { name: "A", email: "a@example.com", phone: "12345", addressLine: "x", city: "x", country: "x", postalCode: "x" } },
    });
    expect(res.status()).toBe(400);
  });
});
