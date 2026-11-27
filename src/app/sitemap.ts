import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/catalog/taxonomy";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.AUTH_URL ?? "http://localhost:3000";
  const statics = ["", "/marketplace", "/categories", "/collections", "/deals", "/about", "/contact", "/privacy", "/terms"].map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7 }));
  const cats = CATEGORIES.map((c) => ({ url: `${base}/category/${c.slug}`, changeFrequency: "daily" as const, priority: 0.6 }));
  let products: MetadataRoute.Sitemap = [];
  try {
    const rows = await db.product.findMany({ where: { status: "ACTIVE", visible: true }, select: { slug: true, updatedAt: true }, take: 5000 });
    products = rows.map((r) => ({ url: `${base}/product/${r.slug}`, lastModified: r.updatedAt, priority: 0.5 }));
  } catch {}
  return [...statics, ...cats, ...products];
}
