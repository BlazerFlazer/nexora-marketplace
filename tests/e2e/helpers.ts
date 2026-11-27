import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const ADMIN = { email: process.env.ADMIN_EMAIL ?? "admin@nexora.demo", password: process.env.ADMIN_INITIAL_PASSWORD ?? "Nexora!Control2026#X7" };

export function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
}

export async function registerViaApi(request: APIRequestContext, tag = "user") {
  const email = uniqueEmail(tag);
  const res = await request.post("/api/auth/register", { data: { name: "E2E Tester", email, password: "E2eTester2026" } });
  expect(res.ok()).toBeTruthy();
  return email;
}

export async function adminLogin(request: APIRequestContext) {
  const res = await request.post("/api/admin/auth/login", { data: ADMIN });
  expect(res.status(), await res.text()).toBe(200);
}

export async function firstProduct(request: APIRequestContext, query = "") {
  const res = await request.get(`/api/products?per=4&stock=1${query}`);
  const body = (await res.json()) as { items: { id: string; slug: string; title: string; finalPrice: string }[] };
  expect(body.items.length).toBeGreaterThan(0);
  return body.items[0]!;
}

/** Waits until client components have hydrated (the cart query has rendered a count). */
export async function hydrated(page: Page) {
  await expect(page.getByTestId("cart-count").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}
