import "server-only";
import type { Prisma } from "@prisma/client";
import { cache } from "react";
import { db } from "@/lib/db";
import { unitPrice } from "@/lib/pricing";
import type { ProductQuery } from "@/lib/validation";
import { CATEGORIES } from "@/lib/catalog/taxonomy";

export const cardSelect = {
  id: true,
  slug: true,
  title: true,
  thumbnail: true,
  price: true,
  discountPercent: true,
  rating: true,
  reviewCount: true,
  stock: true,
  source: true,
  createdAt: true,
  brand: { select: { name: true } },
  category: { select: { slug: true, name: true } },
  images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 2 },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export interface ProductCardData {
  id: string;
  slug: string;
  title: string;
  brand: string | null;
  category: string;
  categorySlug: string;
  thumbnail: string;
  hoverImage: string | null;
  price: string;
  finalPrice: string;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  stock: number;
  source: string;
}

export function toCard(p: CardRow): ProductCardData {
  const hover = p.images.find((i) => i.url !== p.thumbnail)?.url ?? null;
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    brand: p.brand?.name ?? null,
    category: p.category.name,
    categorySlug: p.category.slug,
    thumbnail: p.thumbnail,
    hoverImage: hover,
    price: p.price.toFixed(2),
    finalPrice: unitPrice(p.price.toString(), p.discountPercent.toString()).toFixed(2),
    discountPercent: Number(p.discountPercent),
    rating: Number(p.rating),
    reviewCount: p.reviewCount,
    stock: p.stock,
    source: p.source,
  };
}

export const publicWhere: Prisma.ProductWhereInput = { status: "ACTIVE", visible: true };

function buildWhere(q: Partial<ProductQuery>): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [publicWhere];
  if (q.q) {
    const term = q.q.trim();
    and.push({
      OR: [
        { title: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { brand: { name: { contains: term, mode: "insensitive" } } },
        { category: { name: { contains: term, mode: "insensitive" } } },
      ],
    });
  }
  if (q.category) and.push({ category: { slug: q.category } });
  if (q.brand) {
    const brands = q.brand.split(",").filter(Boolean).slice(0, 20);
    if (brands.length) and.push({ brand: { slug: { in: brands } } });
  }
  if (q.min !== undefined) and.push({ finalPrice: { gte: q.min } });
  if (q.max !== undefined && q.max > 0) and.push({ finalPrice: { lte: q.max } });
  if (q.rating) and.push({ rating: { gte: q.rating } });
  if (q.discount) and.push({ discountPercent: { gte: 5 } });
  if (q.stock) and.push({ stock: { gt: 0 } });
  return { AND: and };
}

function orderBy(sort: ProductQuery["sort"]): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc": return [{ finalPrice: "asc" }];
    case "price-desc": return [{ finalPrice: "desc" }];
    case "rating": return [{ rating: "desc" }, { reviewCount: "desc" }];
    case "discount": return [{ discountPercent: "desc" }];
    case "newest": return [{ createdAt: "desc" }];
    default: return [{ featured: "desc" }, { viewCount: "desc" }, { rating: "desc" }];
  }
}

export async function searchProducts(q: ProductQuery) {
  const where = buildWhere(q);
  const [rows, total] = await Promise.all([
    db.product.findMany({ where, orderBy: [...orderBy(q.sort), { id: "asc" }], skip: (q.page - 1) * q.per, take: q.per, select: cardSelect }),
    db.product.count({ where }),
  ]);
  return { items: rows.map(toCard), total, page: q.page, per: q.per, pages: Math.max(1, Math.ceil(total / q.per)) };
}

/** Facets for the filter sidebar, scoped to the active category/search but not to the brand filter itself. */
export async function facets(q: Partial<ProductQuery>) {
  const where = buildWhere({ q: q.q, category: q.category });
  const [brands, agg] = await Promise.all([
    db.brand.findMany({
      where: { products: { some: where } },
      select: { slug: true, name: true, _count: { select: { products: { where } } } },
      orderBy: { name: "asc" },
      take: 60,
    }),
    db.product.aggregate({ where, _min: { finalPrice: true }, _max: { finalPrice: true } }),
  ]);
  return {
    brands: brands.map((b) => ({ slug: b.slug, name: b.name, count: b._count.products })),
    minPrice: Math.floor(Number(agg._min.finalPrice ?? 0)),
    maxPrice: Math.ceil(Number(agg._max.finalPrice ?? 0)),
  };
}

export const categoryStats = cache(async () => {
  try {
    const cats = await db.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true, description: true, accent: true, image: true, featured: true, _count: { select: { products: { where: publicWhere } } } },
    });
    return cats.map((c) => ({ ...c, count: c._count.products, icon: CATEGORIES.find((d) => d.slug === c.slug)?.icon ?? "Box" }));
  } catch {
    return CATEGORIES.map((c) => ({ ...c, image: null, featured: false, count: 0 }));
  }
});

export async function productsByIds(ids: string[]): Promise<ProductCardData[]> {
  if (!ids.length) return [];
  const rows = await db.product.findMany({ where: { id: { in: ids.slice(0, 50) }, ...publicWhere }, select: cardSelect });
  const map = new Map(rows.map((r) => [r.id, toCard(r)]));
  return ids.map((id) => map.get(id)).filter((x): x is ProductCardData => !!x);
}

export async function trending(take = 12) {
  const rows = await db.product.findMany({
    where: { ...publicWhere, stock: { gt: 0 } },
    orderBy: [{ featured: "desc" }, { viewCount: "desc" }, { rating: "desc" }],
    take,
    select: cardSelect,
  });
  return rows.map(toCard);
}

export async function deals(take = 8) {
  const rows = await db.product.findMany({
    where: { ...publicWhere, stock: { gt: 0 }, discountPercent: { gte: 10 } },
    orderBy: [{ discountPercent: "desc" }],
    take,
    select: cardSelect,
  });
  return rows.map(toCard);
}

export async function getProduct(slug: string) {
  return db.product.findFirst({
    where: { slug, ...publicWhere },
    include: {
      brand: true,
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      specs: { orderBy: { sortOrder: "asc" } },
      reviews: { orderBy: { createdAt: "desc" }, take: 20 },
      model3d: true,
    },
  });
}

export async function related(productId: string, categoryId: string, take = 8) {
  const rows = await db.product.findMany({
    where: { ...publicWhere, categoryId, NOT: { id: productId } },
    orderBy: [{ rating: "desc" }],
    take,
    select: cardSelect,
  });
  return rows.map(toCard);
}

export async function suggest(term: string) {
  const t = term.trim();
  if (t.length < 2) return { products: [], categories: [], brands: [] };
  const [products, brands] = await Promise.all([
    db.product.findMany({
      where: { ...publicWhere, title: { contains: t, mode: "insensitive" } },
      select: { slug: true, title: true, thumbnail: true, price: true, discountPercent: true },
      take: 6,
      orderBy: { rating: "desc" },
    }),
    db.brand.findMany({ where: { name: { contains: t, mode: "insensitive" } }, select: { slug: true, name: true }, take: 4 }),
  ]);
  const lower = t.toLowerCase();
  return {
    products: products.map((p) => ({ slug: p.slug, title: p.title, thumbnail: p.thumbnail, finalPrice: unitPrice(p.price.toString(), p.discountPercent.toString()).toFixed(2) })),
    categories: CATEGORIES.filter((c) => c.name.toLowerCase().includes(lower)).map((c) => ({ slug: c.slug, name: c.name })),
    brands,
  };
}
