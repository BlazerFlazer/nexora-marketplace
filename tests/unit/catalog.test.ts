import { describe, expect, it, vi } from "vitest";
import { fetchProvider, fingerprint, isTrustedEndpoint, normalize, PROVIDERS } from "@/lib/catalog/providers";
import { mapCategory, CATEGORIES } from "@/lib/catalog/taxonomy";

const dummy = {
  products: [
    {
      id: 1, title: "iPhone 9", description: "An apple mobile", category: "smartphones", price: 549, discountPercentage: 12.96, rating: 4.69, stock: 94,
      brand: "Apple", sku: "SKU1", weight: 2, dimensions: { width: 1, height: 2, depth: 3 }, reviews: [{ rating: 5, comment: "Great", reviewerName: "Ann", date: "2024-01-01T00:00:00Z" }],
      images: ["https://cdn.dummyjson.com/a.webp"], thumbnail: "https://cdn.dummyjson.com/t.webp",
    },
    { id: 2, title: "", category: "x", price: -1 }, // invalid → rejected
  ],
  total: 2,
};
const fake = [{ id: 7, title: "Mens Cotton Jacket", price: 55.99, description: "Warm", category: "men's clothing", image: "https://fakestoreapi.com/img/1.jpg", rating: { rate: 4.7, count: 500 } }];

describe("normalization", () => {
  it("maps DummyJSON into the unified model and rejects invalid rows", () => {
    const { products, rejected } = normalize("dummyjson", dummy);
    expect(rejected).toBe(1);
    const p = products[0]!;
    expect(p).toMatchObject({ source: "DUMMYJSON", externalId: "1", title: "iPhone 9", brand: "Apple", categorySlug: "smartphones", price: 549, discountPercent: 12.96, stock: 94, reviewCount: 1 });
    expect(p.specs.find((s) => s.label === "Dimensions")?.value).toContain("1 × 2 × 3");
    expect(p.slug).toMatch(/^iphone-9-dj1$/);
  });
  it("maps FakeStore and labels its missing stock data", () => {
    const { products } = normalize("fakestore", fake);
    expect(products[0]).toMatchObject({ source: "FAKESTORE", categorySlug: "fashion", reviewCount: 500, rating: 4.7, discountPercent: 0 });
    expect(products[0]!.specs.some((s) => s.value.includes("Demo allocation"))).toBe(true);
  });
  it("throws on a structurally invalid payload", () => {
    expect(() => normalize("dummyjson", { nope: true })).toThrow();
    expect(() => normalize("fakestore", { nope: true })).toThrow();
  });
});

describe("taxonomy", () => {
  it("defines exactly the twelve storefront categories", () => {
    expect(CATEGORIES.map((c) => c.slug)).toEqual(["electronics", "fashion", "smartphones", "beauty", "home-living", "furniture", "groceries", "sports", "accessories", "automotive", "gaming", "fragrances"]);
  });
  it("routes provider categories and gaming keywords", () => {
    expect(mapCategory("laptops", "MacBook")).toBe("electronics");
    expect(mapCategory("jewelery", "Ring")).toBe("accessories");
    expect(mapCategory("electronics", "WD Gaming Drive for PlayStation 4")).toBe("gaming");
    expect(mapCategory("unknown-thing", "Widget")).toBe("accessories");
  });
});

describe("duplicate detection", () => {
  it("fingerprints are order- and punctuation-insensitive", () => {
    expect(fingerprint("Samsung Galaxy S10, Black!", "Samsung")).toBe(fingerprint("black galaxy samsung S10", "samsung"));
    expect(fingerprint("Galaxy S10", "Samsung")).not.toBe(fingerprint("Galaxy S10", "Apple"));
  });
});

describe("provider fetching", () => {
  it("only trusts the fixed endpoints (SSRF guard)", () => {
    expect(isTrustedEndpoint(PROVIDERS.dummyjson.endpoint)).toBe(true);
    expect(isTrustedEndpoint("http://169.254.169.254/latest/meta-data")).toBe(false);
  });
  it("retries 5xx with backoff and then succeeds", async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(new Response("down", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(fake), { status: 200 }));
    const r = await fetchProvider("fakestore", { fetchImpl: f as unknown as typeof fetch, retries: 2 });
    expect(f).toHaveBeenCalledTimes(2);
    expect(r.attempts).toBe(2);
  });
  it("does not retry 4xx", async () => {
    const f = vi.fn().mockResolvedValue(new Response("nope", { status: 404 }));
    await expect(fetchProvider("fakestore", { fetchImpl: f as unknown as typeof fetch, retries: 3 })).rejects.toThrow("HTTP 404");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("times out hung requests", async () => {
    const f = vi.fn((_u: string, init: RequestInit) => new Promise((_r, reject) => init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })))));
    await expect(fetchProvider("dummyjson", { fetchImpl: f as unknown as typeof fetch, retries: 0, timeoutMs: 50 })).rejects.toThrow(/Timed out/);
  });
});
