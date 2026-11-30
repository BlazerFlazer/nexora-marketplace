import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getProduct, related } from "@/server/catalog";
import { unitPrice, deliveryWindow } from "@/lib/pricing";
import { getUser } from "@/lib/auth/session";
import { track } from "@/server/analytics";
import { TgProduct } from "@/components/tg/product";

export const dynamic = "force-dynamic";

export default async function MiniAppProduct(props: PageProps<"/tg/product/[slug]">) {
  const { slug } = await props.params;
  const p = await getProduct(slug);
  if (!p) notFound();
  const user = await getUser();
  await Promise.all([
    db.product.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } } }),
    track({ type: "product_view", productId: p.id, category: p.category.slug, userId: user?.id, meta: { via: "telegram" } }),
    user ? db.recentlyViewed.upsert({ where: { userId_productId: { userId: user.id, productId: p.id } }, create: { userId: user.id, productId: p.id }, update: { viewedAt: new Date() } }) : Promise.resolve(),
  ]);
  const rel = await related(p.id, p.categoryId, 6);
  const std = deliveryWindow("STANDARD");
  return (
    <TgProduct
      p={{
        id: p.id,
        slug: p.slug,
        title: p.title,
        description: p.description,
        brand: p.brand?.name ?? null,
        category: p.category.name,
        thumbnail: p.thumbnail,
        images: p.images.length ? p.images.map((i) => i.url) : [p.thumbnail],
        price: p.price.toFixed(2),
        finalPrice: unitPrice(p.price.toString(), p.discountPercent.toString()).toFixed(2),
        discountPercent: Number(p.discountPercent),
        rating: Number(p.rating),
        reviewCount: p.reviewCount,
        stock: p.stock,
        specs: p.specs.map((s) => ({ label: s.label, value: s.value })),
      }}
      related={rel}
      eta={`${std.from.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${std.to.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
    />
  );
}
