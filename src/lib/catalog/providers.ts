import { z } from "zod";
import { mapCategory } from "./taxonomy";
import { slugify } from "../utils";

/**
 * External catalog providers. Only these two hard-coded endpoints are ever fetched (SSRF guard):
 * the admin can enable/disable providers but can never point the server at an arbitrary URL.
 */
export const PROVIDERS = {
  dummyjson: { id: "dummyjson", name: "DummyJSON", endpoint: "https://dummyjson.com/products?limit=0" },
  fakestore: { id: "fakestore", name: "Fake Store API", endpoint: "https://fakestoreapi.com/products" },
} as const;
export type ProviderId = keyof typeof PROVIDERS;
export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export function isTrustedEndpoint(url: string): boolean {
  return Object.values(PROVIDERS).some((p) => p.endpoint === url);
}

/** Unified internal product model produced by every provider. */
export interface NormalizedProduct {
  source: "DUMMYJSON" | "FAKESTORE" | "LOCAL";
  externalId: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  stock: number;
  sku: string | null;
  brand: string | null;
  categorySlug: string;
  thumbnail: string;
  images: string[];
  specs: { label: string; value: string }[];
  reviews: { author: string; rating: number; comment: string; date: string }[];
}

// ── DummyJSON ──
const DummyReview = z.object({
  rating: z.number(),
  comment: z.string(),
  date: z.string().optional(),
  reviewerName: z.string(),
});
const DummyProduct = z.object({
  id: z.number(),
  title: z.string().min(1),
  description: z.string().default(""),
  category: z.string(),
  price: z.number().nonnegative(),
  discountPercentage: z.number().default(0),
  rating: z.number().default(0),
  stock: z.number().default(0),
  brand: z.string().optional(),
  sku: z.string().optional(),
  weight: z.number().optional(),
  dimensions: z.object({ width: z.number(), height: z.number(), depth: z.number() }).optional(),
  warrantyInformation: z.string().optional(),
  shippingInformation: z.string().optional(),
  availabilityStatus: z.string().optional(),
  returnPolicy: z.string().optional(),
  minimumOrderQuantity: z.number().optional(),
  reviews: z.array(DummyReview).default([]),
  images: z.array(z.string()).default([]),
  thumbnail: z.string().default(""),
});
export const DummyResponse = z.object({ products: z.array(z.unknown()), total: z.number().optional() });

// ── FakeStore ──
const FakeProduct = z.object({
  id: z.number(),
  title: z.string().min(1),
  price: z.number().nonnegative(),
  description: z.string().default(""),
  category: z.string(),
  image: z.string(),
  rating: z.object({ rate: z.number(), count: z.number() }).optional(),
});
export const FakeResponse = z.array(z.unknown());

const clamp = (n: number, a: number, b: number) => Math.min(Math.max(n, a), b);
const money = (n: number) => Math.round(n * 100) / 100;

function normalizeDummy(raw: unknown): NormalizedProduct | null {
  const r = DummyProduct.safeParse(raw);
  if (!r.success) return null;
  const p = r.data;
  const specs: NormalizedProduct["specs"] = [];
  if (p.brand) specs.push({ label: "Brand", value: p.brand });
  if (p.sku) specs.push({ label: "SKU", value: p.sku });
  if (p.weight !== undefined) specs.push({ label: "Weight", value: `${p.weight} g` });
  if (p.dimensions)
    specs.push({ label: "Dimensions", value: `${p.dimensions.width} × ${p.dimensions.height} × ${p.dimensions.depth} cm` });
  if (p.warrantyInformation) specs.push({ label: "Warranty", value: p.warrantyInformation });
  if (p.shippingInformation) specs.push({ label: "Shipping (provider)", value: p.shippingInformation });
  if (p.returnPolicy) specs.push({ label: "Return policy", value: p.returnPolicy });
  if (p.minimumOrderQuantity) specs.push({ label: "Minimum order", value: String(p.minimumOrderQuantity) });
  return {
    source: "DUMMYJSON",
    externalId: String(p.id),
    slug: slugify(`${p.title}-dj${p.id}`),
    title: p.title,
    description: p.description,
    price: money(p.price),
    discountPercent: clamp(money(p.discountPercentage), 0, 90),
    rating: clamp(money(p.rating), 0, 5),
    reviewCount: p.reviews.length,
    stock: Math.max(0, Math.trunc(p.stock)),
    sku: p.sku ?? null,
    brand: p.brand ?? null,
    categorySlug: mapCategory(p.category, p.title),
    thumbnail: p.thumbnail || p.images[0] || "",
    images: p.images.length ? p.images : p.thumbnail ? [p.thumbnail] : [],
    specs,
    reviews: p.reviews.map((rv) => ({
      author: rv.reviewerName,
      rating: clamp(Math.round(rv.rating), 1, 5),
      comment: rv.comment,
      date: rv.date ?? new Date().toISOString(),
    })),
  };
}

function normalizeFake(raw: unknown): NormalizedProduct | null {
  const r = FakeProduct.safeParse(raw);
  if (!r.success) return null;
  const p = r.data;
  return {
    source: "FAKESTORE",
    externalId: String(p.id),
    slug: slugify(`${p.title}`.slice(0, 60) + `-fs${p.id}`),
    title: p.title,
    description: p.description,
    price: money(p.price),
    discountPercent: 0,
    rating: clamp(money(p.rating?.rate ?? 0), 0, 5),
    reviewCount: p.rating?.count ?? 0,
    // FakeStore exposes no stock data — we use a fixed demo allocation and say so in specs.
    stock: 25,
    sku: null,
    brand: null,
    categorySlug: mapCategory(p.category, p.title),
    thumbnail: p.image,
    images: [p.image],
    specs: [
      { label: "Source category", value: p.category },
      { label: "Stock", value: "Demo allocation (provider exposes no stock data)" },
    ],
    reviews: [],
  };
}

export function normalize(provider: ProviderId, payload: unknown): { products: NormalizedProduct[]; rejected: number } {
  let rows: unknown[] = [];
  if (provider === "dummyjson") {
    const r = DummyResponse.safeParse(payload);
    if (!r.success) throw new Error("DummyJSON response failed validation");
    rows = r.data.products;
  } else {
    const r = FakeResponse.safeParse(payload);
    if (!r.success) throw new Error("FakeStore response failed validation");
    rows = r.data;
  }
  const fn = provider === "dummyjson" ? normalizeDummy : normalizeFake;
  const products: NormalizedProduct[] = [];
  let rejected = 0;
  for (const row of rows) {
    const n = fn(row);
    if (n) products.push(n);
    else rejected++;
  }
  return { products, rejected };
}

/** Title fingerprint used for cross-provider duplicate detection. */
export function fingerprint(title: string, brand: string | null): string {
  const t = title
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .sort()
    .join(" ");
  return `${(brand ?? "").toLowerCase().trim()}|${t}`;
}

export interface FetchOptions {
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
}

/** fetch with timeout + exponential backoff. Retries network errors and 5xx/429 only. */
export async function fetchProvider(
  id: ProviderId,
  { timeoutMs = 8000, retries = 2, fetchImpl = fetch }: FetchOptions = {},
): Promise<{ payload: unknown; latencyMs: number; attempts: number }> {
  const url = PROVIDERS[id].endpoint;
  if (!isTrustedEndpoint(url)) throw new Error("Untrusted endpoint");
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { signal: ctrl.signal, headers: { accept: "application/json" }, cache: "no-store" });
      if (!res.ok) {
        const retriable = res.status >= 500 || res.status === 429;
        lastErr = new Error(`HTTP ${res.status}`);
        if (!retriable) break;
      } else {
        return { payload: await res.json(), latencyMs: Date.now() - started, attempts: attempt + 1 };
      }
    } catch (e) {
      lastErr = e instanceof Error && e.name === "AbortError" ? new Error(`Timed out after ${timeoutMs} ms`) : e;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
  }
  throw lastErr instanceof Error ? lastErr : new Error("Request failed");
}
