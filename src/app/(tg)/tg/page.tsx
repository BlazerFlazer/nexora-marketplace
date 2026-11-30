import { db } from "@/lib/db";
import { getConfig } from "@/lib/config/site";
import { cardSelect, categoryStats, publicWhere, toCard, trending } from "@/server/catalog";
import { COLLECTIONS } from "@/lib/collections";
import { TgHome } from "@/components/tg/home";

export const dynamic = "force-dynamic";

export default async function MiniAppHome() {
  const [tgCfg, cats, trend, recommended, promos] = await Promise.all([
    getConfig("telegram"),
    categoryStats(),
    trending(10).catch(() => []),
    db.product.findMany({ where: { ...publicWhere, stock: { gt: 0 }, rating: { gte: 4.5 } }, orderBy: [{ reviewCount: "desc" }], take: 6, select: cardSelect }).then((r) => r.map(toCard)).catch(() => []),
    db.promoCode.findMany({ where: { enabled: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }], startsAt: { lte: new Date() } }, orderBy: { createdAt: "asc" }, take: 5 }).catch(() => []),
  ]);
  const featured = COLLECTIONS[0]!;
  const featuredItems = (
    await db.product.findMany({ where: { ...publicWhere, category: { slug: { in: featured.categories } }, rating: { gte: featured.minRating ?? 0 } }, orderBy: [{ rating: "desc" }], take: 8, select: cardSelect }).catch(() => [])
  ).map(toCard);

  return (
    <TgHome
      cfg={tgCfg.miniApp}
      categories={cats.map((c) => ({ slug: c.slug, name: c.name, accent: c.accent, icon: c.icon, count: c.count, image: c.image }))}
      trending={trend}
      recommended={recommended}
      featured={{ title: featured.title, kicker: featured.kicker, items: featuredItems }}
      promos={promos.map((p) => ({ code: p.code, description: p.description, type: p.type, value: Number(p.value), minOrderAmount: Number(p.minOrderAmount) }))}
    />
  );
}
