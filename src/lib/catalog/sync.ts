import { Prisma, type PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { CATEGORIES } from "./taxonomy";
import { fetchProvider, fingerprint, normalize, PROVIDERS, type NormalizedProduct, type ProviderId } from "./providers";
import { slugify } from "../utils";

/** Fields an admin can override. Once edited, synchronization leaves them alone. */
export const SYNCABLE_FIELDS = [
  "title",
  "description",
  "price",
  "discountPercent",
  "stock",
  "thumbnail",
  "images",
  "categoryId",
  "brandId",
  "specs",
] as const;
export type SyncableField = (typeof SYNCABLE_FIELDS)[number];

export interface SyncResult {
  provider: ProviderId;
  status: "success" | "partial" | "failed";
  created: number;
  updated: number;
  skipped: number;
  duplicates: number;
  message: string;
  durationMs: number;
}

export async function ensureCategories(db: PrismaClient) {
  for (const [i, c] of CATEGORIES.entries()) {
    await db.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, name: c.name, description: c.description, accent: c.accent, sortOrder: i, featured: i < 6 },
      update: {},
    });
  }
}

/**
 * Imports normalized products with a batched diff: existing rows for the source (with their images,
 * specs and override locks) are loaded in one query, and only products whose provider data actually
 * changed are written. A no-change sync costs a handful of queries — important on Workers, where
 * each database query is a subrequest.
 */
export async function importProducts(
  db: PrismaClient,
  products: NormalizedProduct[],
): Promise<Pick<SyncResult, "created" | "updated" | "skipped" | "duplicates"> & { unchanged: number }> {
  await ensureCategories(db);
  const categories = new Map((await db.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
  const brands = new Map((await db.brand.findMany({ select: { id: true, slug: true } })).map((b) => [b.slug, b.id]));
  const sources = [...new Set(products.map((p) => p.source))];
  const existingRows = await db.product.findMany({
    where: { source: { in: sources } },
    select: {
      id: true, source: true, externalId: true, overriddenFields: true, title: true, description: true, price: true, discountPercent: true,
      rating: true, reviewCount: true, stock: true, thumbnail: true, categoryId: true, brandId: true, fingerprint: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
      specs: { select: { label: true, value: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  const existingByKey = new Map(existingRows.map((r) => [`${r.source}:${r.externalId}`, r]));
  const foreignFingerprints = new Map<string, Set<string>>(); // fingerprint -> sources holding it
  for (const r of await db.product.findMany({ where: { fingerprint: { not: null } }, select: { fingerprint: true, source: true } })) {
    if (!foreignFingerprints.has(r.fingerprint!)) foreignFingerprints.set(r.fingerprint!, new Set());
    foreignFingerprints.get(r.fingerprint!)!.add(r.source);
  }
  const takenSlugs = new Set((await db.product.findMany({ select: { slug: true } })).map((r) => r.slug));

  const resolveBrand = async (name: string | null): Promise<string | null> => {
    if (!name) return null;
    const slug = slugify(name);
    if (!slug) return null;
    const hit = brands.get(slug);
    if (hit) return hit;
    const b = await db.brand.upsert({ where: { slug }, create: { slug, name }, update: {} });
    brands.set(slug, b.id);
    return b.id;
  };

  let created = 0, updated = 0, skipped = 0, duplicates = 0, unchanged = 0;

  for (const p of products) {
    const categoryId = categories.get(p.categorySlug);
    if (!categoryId || !p.thumbnail) {
      skipped++;
      continue;
    }
    const fp = fingerprint(p.title, p.brand);
    const existing = existingByKey.get(`${p.source}:${p.externalId}`);

    if (!existing) {
      const holders = foreignFingerprints.get(fp);
      if (holders && [...holders].some((s) => s !== p.source)) {
        duplicates++;
        continue;
      }
      const bId = await resolveBrand(p.brand);
      let slug = p.slug;
      if (takenSlugs.has(slug)) slug = `${slug}-${Date.now().toString(36)}`;
      takenSlugs.add(slug);
      await db.product.create({
        data: {
          slug, title: p.title, description: p.description, price: p.price, discountPercent: p.discountPercent, rating: p.rating,
          reviewCount: p.reviewCount, stock: p.stock, sku: p.sku, thumbnail: p.thumbnail, source: p.source, externalId: p.externalId,
          fingerprint: fp, categoryId, brandId: bId, lastSyncedAt: new Date(),
          images: { create: p.images.slice(0, 8).map((url, i) => ({ url, alt: `${p.title} — view ${i + 1}`, sortOrder: i })) },
          specs: { create: p.specs.map((s, i) => ({ ...s, sortOrder: i })) },
          reviews: { create: p.reviews.map((r) => ({ author: r.author, rating: r.rating, comment: r.comment, createdAt: new Date(r.date) })) },
        },
      });
      if (!foreignFingerprints.has(fp)) foreignFingerprints.set(fp, new Set());
      foreignFingerprints.get(fp)!.add(p.source);
      created++;
      continue;
    }

    const locked = new Set(existing.overriddenFields);
    const data: Prisma.ProductUncheckedUpdateInput = {};
    const set = <K extends keyof Prisma.ProductUncheckedUpdateInput>(k: K, v: Prisma.ProductUncheckedUpdateInput[K], differs: boolean) => {
      if (differs) data[k] = v;
    };
    set("rating", p.rating, Number(existing.rating) !== p.rating);
    set("reviewCount", p.reviewCount, existing.reviewCount !== p.reviewCount);
    set("fingerprint", fp, existing.fingerprint !== fp);
    if (!locked.has("title")) set("title", p.title, existing.title !== p.title);
    if (!locked.has("description")) set("description", p.description, existing.description !== p.description);
    if (!locked.has("price")) set("price", p.price, Number(existing.price) !== p.price);
    if (!locked.has("discountPercent")) set("discountPercent", p.discountPercent, Number(existing.discountPercent) !== p.discountPercent);
    if (!locked.has("stock")) set("stock", p.stock, existing.stock !== p.stock);
    if (!locked.has("thumbnail")) set("thumbnail", p.thumbnail, existing.thumbnail !== p.thumbnail);
    if (!locked.has("categoryId")) set("categoryId", categoryId, existing.categoryId !== categoryId);
    if (!locked.has("brandId")) {
      const bId = await resolveBrand(p.brand);
      set("brandId", bId, existing.brandId !== bId);
    }
    const newImages = p.images.slice(0, 8);
    const imagesChanged = !locked.has("images") && JSON.stringify(existing.images.map((i) => i.url)) !== JSON.stringify(newImages);
    const specsChanged = !locked.has("specs") && JSON.stringify(existing.specs.map((s) => [s.label, s.value])) !== JSON.stringify(p.specs.map((s) => [s.label, s.value]));

    if (Object.keys(data).length === 0 && !imagesChanged && !specsChanged) {
      unchanged++;
      continue;
    }
    data.lastSyncedAt = new Date();
    await db.$transaction(async (tx) => {
      await tx.product.update({ where: { id: existing.id }, data });
      if (imagesChanged) {
        await tx.productImage.deleteMany({ where: { productId: existing.id } });
        await tx.productImage.createMany({ data: newImages.map((url, i) => ({ productId: existing.id, url, alt: `${p.title} — view ${i + 1}`, sortOrder: i })) });
      }
      if (specsChanged) {
        await tx.productSpecification.deleteMany({ where: { productId: existing.id } });
        await tx.productSpecification.createMany({ data: p.specs.map((s, i) => ({ productId: existing.id, ...s, sortOrder: i })) });
      }
    });
    updated++;
  }
  return { created, updated, skipped, duplicates, unchanged };
}

export async function ensureProviders(db: PrismaClient) {
  for (const p of Object.values(PROVIDERS)) {
    await db.aPIProvider.upsert({
      where: { id: p.id },
      create: { id: p.id, name: p.name, endpoint: p.endpoint },
      update: { endpoint: p.endpoint, name: p.name },
    });
  }
}

export async function syncProvider(
  db: PrismaClient,
  id: ProviderId,
  trigger: "manual" | "auto" | "seed",
  opts: { fetchImpl?: typeof fetch; timeoutMs?: number; retries?: number } = {},
): Promise<SyncResult> {
  await ensureProviders(db);
  const started = Date.now();
  const provider = await db.aPIProvider.findUniqueOrThrow({ where: { id } });
  const base = { provider: id, created: 0, updated: 0, skipped: 0, duplicates: 0 };

  if (!provider.enabled) {
    return { ...base, status: "failed", message: "Provider is disabled", durationMs: 0 };
  }
  await db.aPIProvider.update({ where: { id }, data: { lastAttemptAt: new Date() } });

  let result: SyncResult;
  try {
    const { payload, latencyMs } = await fetchProvider(id, opts);
    const { products, rejected } = normalize(id, payload);
    const counts = await importProducts(db, products);
    const status = rejected > 0 ? "partial" : "success";
    result = {
      ...base,
      ...counts,
      skipped: counts.skipped + rejected,
      status,
      message: `${products.length} valid, ${rejected} rejected by validation, ${counts.unchanged} unchanged`,
      durationMs: Date.now() - started,
    };
    const importedCount = await db.product.count({ where: { source: id === "dummyjson" ? "DUMMYJSON" : "FAKESTORE" } });
    await db.aPIProvider.update({
      where: { id },
      data: { status: "up", lastSuccessAt: new Date(), lastLatencyMs: latencyMs, importedCount },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    result = { ...base, status: "failed", message, durationMs: Date.now() - started };
    await db.aPIProvider.update({ where: { id }, data: { status: "down", failedRequests: { increment: 1 } } });
  }

  await db.synchronizationLog.create({
    data: {
      providerId: id,
      trigger,
      status: result.status,
      created: result.created,
      updated: result.updated,
      skipped: result.skipped,
      duplicates: result.duplicates,
      message: result.message.slice(0, 500),
      durationMs: result.durationMs,
    },
  });
  return result;
}

/** Bundled snapshot of normalized provider data, used when the live APIs are unreachable. */
export async function loadFallbackCatalog(): Promise<NormalizedProduct[]> {
  const file = path.join(process.cwd(), "data", "fallback-catalog.json");
  const raw = await readFile(file, "utf8");
  return JSON.parse(raw) as NormalizedProduct[];
}
