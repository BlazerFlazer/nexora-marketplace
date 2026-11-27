import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { cardSelect, publicWhere, toCard } from "@/server/catalog";
import { COLLECTIONS } from "@/lib/collections";
import { ProductCard } from "@/components/shop/product-card";
import { CollectionXp } from "@/components/catalog/category-xp";

export const metadata: Metadata = { title: "Collections", description: "Editorial selections built from the synced catalog." };
export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const data = await Promise.all(
    COLLECTIONS.map(async (c) => ({
      c,
      items: (
        await db.product.findMany({
          where: { ...publicWhere, category: { slug: { in: c.categories } }, ...(c.minRating ? { rating: { gte: c.minRating } } : {}) },
          orderBy: [{ rating: "desc" }, { reviewCount: "desc" }],
          take: 4,
          select: cardSelect,
        })
      ).map(toCard),
    })),
  );
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-12 sm:px-6">
      <p className="kicker mb-3">Collections</p>
      <h1 className="font-display max-w-4xl text-[clamp(2.6rem,7vw,6rem)] font-bold leading-[0.88] tracking-[-0.05em]">Four moods, curated by rules — not by hand-picked fakes.</h1>
      <div className="mt-16 space-y-24">
        {data.map(({ c, items }, i) => (
          <section key={c.slug} id={c.slug} className="scroll-mt-28">
            <CollectionXp slug={c.slug} />
            <div className={`grid gap-8 lg:grid-cols-[1fr_2fr] ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              <div className="flex flex-col justify-between rounded-[32px] p-8" style={{ background: `color-mix(in srgb, ${c.accent} 14%, transparent)` }}>
                <div>
                  <p className="kicker">{c.kicker}</p>
                  <h2 className="mt-3 font-display text-5xl font-bold tracking-[-0.04em]">{c.title}</h2>
                  <p className="mt-4 max-w-sm text-ink-2">{c.copy}</p>
                </div>
                <Link href={`/marketplace?category=${c.categories[0]}&sort=rating`} className="mt-10 inline-flex items-center gap-1.5 text-sm font-bold">
                  Shop the mood <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {items.map((p) => (
                  <ProductCard key={p.id} p={p} />
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
