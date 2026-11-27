import { z } from "zod";
import { body, HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { productsByIds } from "@/server/catalog";
import { awardXp } from "@/server/xp";
import { XP_RULES } from "@/lib/xp";
import { track } from "@/server/analytics";

export const GET = route(async () => {
  const user = await requireUser();
  const items = await db.wishlistItem.findMany({ where: { wishlist: { userId: user.id } }, orderBy: { createdAt: "desc" }, select: { productId: true } });
  const ids = items.map((i) => i.productId);
  return { ids, items: await productsByIds(ids) };
});

/** Toggle a product in the signed-in user's wishlist. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const { productId } = await body(req, z.object({ productId: z.string().min(1).max(40) }));
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) throw new HttpError(404, "Product not found");
  const wl = await db.wishlist.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
  const existing = await db.wishlistItem.findUnique({ where: { wishlistId_productId: { wishlistId: wl.id, productId } } });
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    return { saved: false, xp: null };
  }
  await db.wishlistItem.create({ data: { wishlistId: wl.id, productId } });
  await track({ type: "wishlist_add", userId: user.id, productId });
  const xp = await awardXp(user.id, "wishlist_add", productId, XP_RULES.wishlist_add);
  return { saved: true, xp };
});
