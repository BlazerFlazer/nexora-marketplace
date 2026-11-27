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

async function brandId(db: PrismaClient | Prisma.TransactionClient, name: string | null): Promise<string | null> {
  if (!name) return null;
  const slug = slugify(name);
  if (!slug) return null;
  const b = await db.brand.upsert({ where: { slug }, create: { slug, name }, update: {} });
  return b.id;
}

export async function importProducts(
  db: PrismaClient,
  products: NormalizedProduct[],
): Promise<Pick<SyncResult, "created" | "updated" | "skipped" | "duplicates">> {
  await ensureCategories(db);
  const categories = new Map((await db.category.findMany()).map((c) => [c.slug, c.id]));
  let created = 0,
    updated = 0,
    skipped = 0,
    duplicates = 0;

  for (const p of products) {
    const categoryId = categories.get(p.categorySlug);
    if (!categoryId || !p.thumbnail) {
      skipped++;
      continue;
    }
    const fp = fingerprint(p.title, p.brand);
    const existing = await db.product.findUnique({
      where: { source_externalId: { source: p.source, externalId: p.externalId } },
      select: { id: true, overriddenFields: true },
    });

    if (!existing) {
      const dup = await db.product.findFirst({ where: { fingerprint: fp, NOT: { source: p.source } }, select: { id: true } });
      if (dup) {
        duplicates++;
        continue;
      }
      const bId = await brandId(db, p.brand);
      let slug = p.slug;
      if (await db.product.findUnique({ where: { slug }, select: { id: true } })) slug = `${slug}-${Date.now().toString(36)}`;
      await db.product.create({
        data: {
          slug,
          title: p.title,
          description: p.description,
          price: p.price,
          discountPercent: p.discountPercent,
          rating: p.rating,
          reviewCount: p.reviewCount,
          stock: p.stock,
          sku: p.sku,
          thumbnail: p.thumbnail,
          source: p.source,
          externalId: p.externalId,
          fingerprint: fp,
          categoryId,
          brandId: bId,
          lastSyncedAt: new Date(),
          images: { create: p.images.slice(0, 8).map((url, i) => ({ url, alt: `${p.title} — view ${i + 1}`, sortOrder: i })) },
          specs: { create: p.specs.map((s, i) => ({ ...s, sortOrder: i })) },
          reviews: {
            create: p.reviews.map((r) => ({ author: r.author, rating: r.rating, comment: r.comment, createdAt: new Date(r.date) })),
          },
        },
      });
      created++;
      continue;
    }

    const locked = new Set(existing.overriddenFields);
    const data: Prisma.ProductUncheckedUpdateInput = {
      rating: p.rating,
      reviewCount: p.reviewCount,
      lastSyncedAt: new Date(),
      fingerprint: fp,
    };
    if (!locked.has("title")) data.title = p.title;
    if (!locked.has("description")) data.description = p.description;
    if (!locked.has("price")) data.price = p.price;
    if (!locked.has("discountPercent")) data.discountPercent = p.discountPercent;
    if (!locked.has("stock")) data.stock = p.stock;
    if (!locked.has("thumbnail")) data.thumbnail = p.thumbnail;
    if (!locked.has("categoryId")) data.categoryId = categoryId;
    if (!locked.has("brandId")) data.brandId = await brandId(db, p.brand);

    await db.$transaction(async (tx) => {
      await tx.product.update({ where: { id: existing.id }, data });
      if (!locked.has("images")) {
        await tx.productImage.deleteMany({ where: { productId: existing.id } });
        await tx.productImage.createMany({
          data: p.images.slice(0, 8).map((url, i) => ({ productId: existing.id, url, alt: `${p.title} — view ${i + 1}`, sortOrder: i })),
        });
      }
      if (!locked.has("specs")) {
        await tx.productSpecification.deleteMany({ where: { productId: existing.id } });
        await tx.productSpecification.createMany({ data: p.specs.map((s, i) => ({ productId: existing.id, ...s, sortOrder: i })) });
      }
    });
    updated++;
  }
  return { created, updated, skipped, duplicates };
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
      message: `${products.length} valid, ${rejected} rejected by validation`,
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
