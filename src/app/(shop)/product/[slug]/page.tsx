import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Star } from "lucide-react";
import { db } from "@/lib/db";
import { getProduct, related } from "@/server/catalog";
import { unitPrice, deliveryWindow } from "@/lib/pricing";
import { getUser } from "@/lib/auth/session";
import { track } from "@/server/analytics";
import { getI18n } from "@/lib/prefs.server";
import { Gallery } from "@/components/product/gallery";
import { PurchasePanel } from "@/components/product/purchase-panel";
import { ProductRail, RecentRail } from "@/components/catalog/recent-rail";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/product/[slug]">): Promise<Metadata> {
  const p = await getProduct((await props.params).slug);
  if (!p) return { title: "Product not found" };
  return {
    title: p.title,
    description: `${p.description.slice(0, 150)} (Demo listing — not for sale.)`,
    openGraph: { title: p.title, description: "Demo listing on NEXORA — not for sale.", images: [{ url: p.thumbnail }] },
  };
}

export default async function ProductPage(props: PageProps<"/product/[slug]">) {
  const { slug } = await props.params;
  const p = await getProduct(slug);
  if (!p) notFound();
  const { t, prefs } = await getI18n();
  const user = await getUser();

  // View tracking (fire-and-forget style but awaited to keep serverless-safe)
  await Promise.all([
    db.product.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } } }),
    track({ type: "product_view", productId: p.id, category: p.category.slug, userId: user?.id }),
    user
      ? db.recentlyViewed.upsert({ where: { userId_productId: { userId: user.id, productId: p.id } }, create: { userId: user.id, productId: p.id }, update: { viewedAt: new Date() } })
      : Promise.resolve(),
  ]);

  const rel = await related(p.id, p.categoryId);
  const fmt = (d: Date) => d.toLocaleDateString(prefs.locale === "ru" ? "ru-RU" : prefs.locale === "uz" ? "uz-UZ" : "en-US", { month: "short", day: "numeric" });
  const std = deliveryWindow("STANDARD");
  const exp = deliveryWindow("EXPRESS");
  const images = p.images.length ? p.images.map((i) => i.url) : [p.thumbnail];
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: p.reviews.filter((r) => r.rating === s).length }));

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1 text-[12.5px] text-ink-2">
        <Link href="/marketplace" className="hover:text-ink">{t("nav.marketplace")}</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/category/${p.category.slug}`} className="hover:text-ink">{p.category.name}</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="truncate text-ink">{p.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <Gallery images={images} title={p.title} modelUrl={p.model3d?.url} authentic={p.model3d?.authentic} />
        <div className="lg:sticky lg:top-24 lg:self-start">
          <PurchasePanel
            p={{
              id: p.id,
              slug: p.slug,
              title: p.title,
              brand: p.brand?.name ?? null,
              category: p.category.name,
              categorySlug: p.category.slug,
              thumbnail: p.thumbnail,
              price: p.price.toFixed(2),
              finalPrice: unitPrice(p.price.toString(), p.discountPercent.toString()).toFixed(2),
              discountPercent: Number(p.discountPercent),
              rating: Number(p.rating),
              reviewCount: p.reviewCount,
              stock: p.stock,
              source: p.source,
            }}
            delivery={{ standard: `${fmt(std.from)} – ${fmt(std.to)}`, express: `${fmt(exp.from)} – ${fmt(exp.to)}` }}
          />
        </div>
      </div>

      <div className="mt-20 grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <section>
          <h2 className="kicker mb-4">{t("product.description")}</h2>
          <p className="max-w-2xl text-[17px] leading-relaxed">{p.description}</p>
          {p.specs.length > 0 && (
            <>
              <h2 className="kicker mb-4 mt-12">{t("product.specs")}</h2>
              <dl className="divide-y divide-line overflow-hidden rounded-3xl border border-line">
                {p.specs.map((s) => (
                  <div key={s.id} className="grid grid-cols-[minmax(120px,1fr)_2fr] gap-4 px-5 py-3.5 text-[14px]">
                    <dt className="text-ink-2">{s.label}</dt>
                    <dd className="font-semibold">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>
        <section id="reviews" className="scroll-mt-28">
          <h2 className="kicker mb-4">{t("product.reviews", { n: p.reviewCount })}</h2>
          <div className="mb-6 flex items-center gap-6 rounded-3xl border border-line p-5">
            <p className="font-display text-6xl font-semibold">{Number(p.rating).toFixed(1)}</p>
            <div className="flex-1 space-y-1.5">
              {dist.map((d) => (
                <div key={d.s} className="flex items-center gap-2 text-[12px]">
                  <span className="w-3 tabular-nums">{d.s}</span>
                  <Star className="h-3 w-3 fill-mint text-mint" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-mint" style={{ width: `${p.reviews.length ? (d.n / p.reviews.length) * 100 : 0}%` }} />
                  </div>
                  <span className="w-4 text-right tabular-nums text-ink-2">{d.n}</span>
                </div>
              ))}
            </div>
          </div>
          {p.reviews.length === 0 ? (
            <p className="text-ink-2">The provider reports a rating from {p.reviewCount} reviews but exposes no review text.</p>
          ) : (
            <ul className="space-y-3">
              {p.reviews.map((r) => (
                <li key={r.id} className="rounded-3xl border border-line p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{r.author}</p>
                    <span className="flex">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? "fill-mint text-mint" : "text-line-strong"}`} />)}</span>
                  </div>
                  <p className="mt-2 text-[14.5px] text-ink-2">{r.comment}</p>
                  <p className="mt-2 text-[11px] text-ink-2">Review from provider sample data</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="-mx-4 sm:-mx-6">
        <ProductRail items={rel} kicker={p.category.name} title={t("product.related")} />
        <RecentRail exclude={p.id} />
      </div>
    </div>
  );
}
