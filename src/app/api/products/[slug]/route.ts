import { HttpError, route } from "@/lib/api";
import { getProduct } from "@/server/catalog";
import { unitPrice } from "@/lib/pricing";

export const GET = route<RouteContext<"/api/products/[slug]">>(async (_req, ctx) => {
  const { slug } = await ctx.params;
  const p = await getProduct(slug);
  if (!p) throw new HttpError(404, "Product not found");
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    brand: p.brand?.name ?? null,
    category: p.category.name,
    thumbnail: p.thumbnail,
    images: p.images.map((i) => i.url),
    price: p.price.toFixed(2),
    finalPrice: unitPrice(p.price.toString(), p.discountPercent.toString()).toFixed(2),
    discountPercent: Number(p.discountPercent),
    rating: Number(p.rating),
    reviewCount: p.reviewCount,
    stock: p.stock,
  };
});
