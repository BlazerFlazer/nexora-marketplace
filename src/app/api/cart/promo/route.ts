import { z } from "zod";
import { body, HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { cartView, loadPromo, purchasableItems, resolveCart } from "@/server/cart";
import { validatePromo } from "@/lib/pricing";
import { rateLimit } from "@/lib/security";
import { clientIp } from "@/lib/auth/session";

const MESSAGES = {
  NOT_FOUND: "That code doesn't exist.",
  DISABLED: "That code is no longer active.",
  NOT_STARTED: "That code isn't active yet.",
  EXPIRED: "That code has expired.",
  LIMIT_REACHED: "That code has reached its usage limit.",
  MIN_AMOUNT: "Your cart doesn't meet this code's minimum amount yet.",
  NO_ELIGIBLE_ITEMS: "No items in your cart are eligible for this code.",
} as const;

export const POST = route(async (req) => {
  await rateLimit(`promo:${await clientIp()}`, 20, 60_000);
  const { code } = await body(req, z.object({ code: z.string().trim().min(2).max(32) }));
  const cart = await resolveCart(true);
  const promo = await loadPromo(code);
  const lines = purchasableItems(cart!).map((i) => ({
    productId: i.productId,
    price: i.product.price.toString(),
    discountPercent: i.product.discountPercent.toString(),
    quantity: i.quantity,
    categorySlug: i.product.category.slug,
  }));
  const v = validatePromo(promo, lines);
  if (!v.ok) throw new HttpError(422, MESSAGES[v.error], v.error);
  await db.cart.update({ where: { id: cart!.id }, data: { promoCode: promo!.code } });
  return cartView(await resolveCart(false));
});

export const DELETE = route(async () => {
  const cart = await resolveCart(false);
  if (cart) await db.cart.update({ where: { id: cart.id }, data: { promoCode: null } });
  return cartView(await resolveCart(false));
});
