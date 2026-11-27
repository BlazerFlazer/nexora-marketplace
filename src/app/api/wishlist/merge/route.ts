import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";

/** Merges a guest's locally saved wishlist into their account after sign-in. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const { ids } = await body(req, z.object({ ids: z.array(z.string().min(1).max(40)).max(100) }));
  const valid = await db.product.findMany({ where: { id: { in: ids } }, select: { id: true } });
  const wl = await db.wishlist.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
  await db.wishlistItem.createMany({ data: valid.map((p) => ({ wishlistId: wl.id, productId: p.id })), skipDuplicates: true });
  return { merged: valid.length };
});
