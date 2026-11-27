import { db } from "@/lib/db";
import { getConfig } from "@/lib/config/site";
import { categoryStats, deals, trending, cardSelect, toCard, publicWhere } from "@/server/catalog";
import { Hero } from "@/components/home/hero";
import { CategoryShowcase } from "@/components/home/categories";
import { TrendingSection } from "@/components/home/trending";
import { FeaturedCollection } from "@/components/home/featured";
import { ExperienceSection } from "@/components/home/experience";
import { DealsSection } from "@/components/home/deals";
import { COLLECTIONS } from "@/lib/collections";

export const dynamic = "force-dynamic";

async function featuredProducts(slugs: string[], category: string) {
  if (slugs.length) {
    const rows = await db.product.findMany({ where: { slug: { in: slugs }, ...publicWhere }, select: cardSelect });
    if (rows.length) return slugs.map((s) => rows.find((r) => r.slug === s)).filter(Boolean).map((r) => toCard(r!));
  }
  const rows = await db.product.findMany({ where: { ...publicWhere, category: { slug: category } }, orderBy: [{ rating: "desc" }], take: 5, select: cardSelect });
  return rows.map(toCard);
}

export default async function HomePage() {
  const home = await getConfig("homepage");
  const [cats, trend, dealItems, featured] = await Promise.all([
    categoryStats(),
    trending(12).catch(() => []),
    deals(8).catch(() => []),
    featuredProducts(home.featuredProductSlugs, home.featuredCategory).catch(() => []),
  ]);
  const productCount = cats.reduce((s, c) => s + c.count, 0);
  const collectionHref = `/collections#${COLLECTIONS.find((c) => c.categories.includes(home.featuredCategory))?.slug ?? COLLECTIONS[0]!.slug}`;

  const sections: Record<string, React.ReactNode> = {
    hero: (
      <Hero
        key="hero"
        headline={home.heroHeadline}
        description={home.heroDescription}
        primary={home.heroPrimaryCta}
        secondary={home.heroSecondaryCta}
        productCount={productCount}
        categoryCount={cats.filter((c) => c.count > 0).length}
      />
    ),
    categories: <CategoryShowcase key="categories" categories={cats} />,
    trending: <TrendingSection key="trending" items={trend} />,
    featured: featured.length ? <FeaturedCollection key="featured" title={home.featuredTitle} copy={home.featuredCopy} products={featured} collectionHref={collectionHref} /> : null,
    experience: <ExperienceSection key="experience" product={trend[0] ?? null} />,
    deals: <DealsSection key="deals" items={dealItems} />,
  };

  return <>{home.sections.filter((s) => s.visible).map((s) => sections[s.key])}</>;
}
