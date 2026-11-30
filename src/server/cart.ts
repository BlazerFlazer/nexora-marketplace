import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getGuestToken, getUser } from "@/lib/auth/session";
import { quote, MAX_LINE_QUANTITY, type DeliveryMethod, type PromoRule } from "@/lib/pricing";
import { HttpError } from "@/lib/api";

export const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          title: true,
          thumbnail: true,
          price: true,
          discountPercent: true,
          stock: true,
          status: true,
          visible: true,
          category: { select: { slug: true, name: true } },
          brand: { select: { name: true } },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

/** Finds (or optionally creates) the cart for the current user or guest. */
export async function resolveCart(create: boolean): Promise<CartWithItems | null> {
  const user = await getUser();
  if (user) {
    const existing = await db.cart.findFirst({ where: { userId: user.id }, include: cartInclude, orderBy: { updatedAt: "desc" } });
    if (existing || !create) return existing;
    return db.cart.create({ data: { userId: user.id }, include: cartInclude });
  }
  const guest = await getGuestToken(create);
  if (!guest) return null;
  const existing = await db.cart.findUnique({ where: { guestToken: guest }, include: cartInclude });
  if (existing || !create) return existing;
  return db.cart.create({ data: { guestToken: guest }, include: cartInclude });
}

/** Moves a guest cart's items into the user's cart after sign-in. */
export async function mergeGuestCart(userId: string) {
  const guest = await getGuestToken(false);
  if (!guest) return;
  const guestCart = await db.cart.findUnique({ where: { guestToken: guest }, include: { items: true } });
  if (!guestCart || guestCart.items.length === 0) return;
  let userCart = await db.cart.findFirst({ where: { userId } });
  if (!userCart) userCart = await db.cart.create({ data: { userId, promoCode: guestCart.promoCode } });
  for (const item of guestCart.items) {
    await db.cartItem.upsert({
      where: { cartId_productId: { cartId: userCart.id, productId: item.productId } },
      create: { cartId: userCart.id, productId: item.productId, quantity: item.quantity },
      update: { quantity: { increment: item.quantity } },
    });
  }
  await db.cartItem.updateMany({ where: { cartId: userCart.id, quantity: { gt: MAX_LINE_QUANTITY } }, data: { quantity: MAX_LINE_QUANTITY } });
  await db.cart.delete({ where: { id: guestCart.id } });
}

export async function loadPromo(code: string | null | undefined): Promise<PromoRule | null> {
  if (!code) return null;
  const p = await db.promoCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!p) return null;
  return {
    code: p.code,
    type: p.type,
    value: p.value.toString(),
    startsAt: p.startsAt,
    expiresAt: p.expiresAt,
    usageLimit: p.usageLimit,
    usedCount: p.usedCount,
    minOrderAmount: p.minOrderAmount.toString(),
    categorySlugs: p.categorySlugs,
    enabled: p.enabled,
  };
}

export function purchasableItems(cart: CartWithItems) {
  return cart.items.filter((i) => i.product.status === "ACTIVE" && i.product.visible && i.product.stock > 0);
}

/** Server-computed cart view. Prices always come from the database, never from the client. */
export async function cartView(cart: CartWithItems | null, delivery: DeliveryMethod = "STANDARD") {
  if (!cart) {
    return { id: null, promoCode: null, items: [], unavailable: [], quote: quote([], delivery) };
  }
  const items = purchasableItems(cart);
  const unavailable = cart.items.filter((i) => !items.includes(i));
  const promo = cart.promoCode ? await loadPromo(cart.promoCode) : null;
  const q = quote(
    items.map((i) => ({
      productId: i.productId,
      price: i.product.price.toString(),
      discountPercent: i.product.discountPercent.toString(),
      quantity: Math.min(i.quantity, i.product.stock),
      categorySlug: i.product.category.slug,
    })),
    delivery,
    promo,
  );
  return {
    id: cart.id,
    promoCode: cart.promoCode,
    items: items.map((i) => {
      const line = q.lines.find((l) => l.productId === i.productId)!;
      return {
        id: i.id,
        productId: i.productId,
        slug: i.product.slug,
        title: i.product.title,
        thumbnail: i.product.thumbnail,
        brand: i.product.brand?.name ?? null,
        category: i.product.category.name,
        categorySlug: i.product.category.slug,
        stock: i.product.stock,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        originalLineTotal: line.originalLineTotal,
      };
    }),
    unavailable: unavailable.map((i) => ({ id: i.id, title: i.product.title, productId: i.productId })),
    quote: q,
  };
}
export type CartView = Awaited<ReturnType<typeof cartView>>;

export async function setCartItem(productId: string, quantity: number, mode: "add" | "set") {
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, stock: true, status: true, visible: true } });
  if (!product || product.status !== "ACTIVE" || !product.visible) throw new HttpError(404, "Product not available");
  const cart = (await resolveCart(true))!;
  const current = cart.items.find((i) => i.productId === productId)?.quantity ?? 0;
  const next = mode === "add" ? current + quantity : quantity;
  const limit = Math.min(product.stock, MAX_LINE_QUANTITY);
  if (next <= 0) {
    await db.cartItem.deleteMany({ where: { cartId: cart.id, productId } });
  } else {
    if (product.stock <= 0) throw new HttpError(409, "Out of stock");
    const qty = Math.min(next, limit);
    await db.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      create: { cartId: cart.id, productId, quantity: qty },
      update: { quantity: qty },
    });
  }
  await db.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
}
