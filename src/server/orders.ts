import "server-only";
import { Prisma, type OrderStatus } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { quote, deliveryWindow } from "@/lib/pricing";
import { HttpError } from "@/lib/api";
import type { CheckoutInput } from "@/lib/validation";
import { loadPromo, purchasableItems, resolveCart } from "./cart";
import type { SessionUser } from "@/lib/auth/session";
import { awardXp } from "./xp";
import { track } from "./analytics";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED_SIMULATED: "Shipped — Simulated",
  DELIVERED_SIMULATED: "Delivered — Simulated",
  CANCELLED: "Cancelled",
  REFUNDED_SIMULATED: "Refunded — Simulated",
};

/** Allowed transitions for the admin status workflow. */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED_SIMULATED", "CANCELLED"],
  SHIPPED_SIMULATED: ["DELIVERED_SIMULATED"],
  DELIVERED_SIMULATED: ["REFUNDED_SIMULATED"],
  CANCELLED: [],
  REFUNDED_SIMULATED: [],
};

const PAYMENT_LABEL = {
  DEMO_CARD: "NEXORA Demo Card •••• 0000",
  DEMO_WALLET: "NEXORA Demo Wallet",
  DEMO_CASH: "Demo cash on delivery",
} as const;

export function orderNumber(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  return `NX-${d}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function placeOrder(input: CheckoutInput, user: SessionUser | null, guestToken: string | null) {
  // Idempotency: a repeated submission with the same key returns the original order.
  const prior = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, select: { id: true, number: true, userId: true, guestToken: true } });
  if (prior) {
    const owns = (user && prior.userId === user.id) || (!user && prior.guestToken && prior.guestToken === guestToken);
    if (!owns) throw new HttpError(409, "Duplicate submission key");
    return { id: prior.id, number: prior.number, duplicate: true };
  }

  const cart = await resolveCart(false);
  if (!cart) throw new HttpError(400, "Your cart is empty");
  const items = purchasableItems(cart);
  if (items.length === 0) throw new HttpError(400, "Your cart has no purchasable items");

  const promo = cart.promoCode ? await loadPromo(cart.promoCode) : null;
  const lines = items.map((i) => ({
    productId: i.productId,
    price: i.product.price.toString(),
    discountPercent: i.product.discountPercent.toString(),
    quantity: i.quantity,
    categorySlug: i.product.category.slug,
  }));
  const q = quote(lines, input.delivery, promo);
  const promoApplied = q.promo?.applied ? q.promo.code : null;
  const window = deliveryWindow(input.delivery);

  try {
    const order = await db.$transaction(
      async (tx) => {
        for (const line of q.lines) {
          // Conditional decrement prevents overselling demo inventory under concurrency.
          const res = await tx.product.updateMany({
            where: { id: line.productId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          });
          if (res.count === 0) throw new HttpError(409, "An item just went out of stock. Review your cart.");
        }
        if (promoApplied) {
          const p = await tx.promoCode.findUniqueOrThrow({ where: { code: promoApplied } });
          const res = await tx.promoCode.updateMany({
            where: { id: p.id, OR: [{ usageLimit: null }, { usedCount: { lt: p.usageLimit ?? 0 } }] },
            data: { usedCount: { increment: 1 } },
          });
          if (res.count === 0) throw new HttpError(409, "That promo code just reached its usage limit");
        }
        const created = await tx.order.create({
          data: {
            number: orderNumber(),
            idempotencyKey: input.idempotencyKey,
            userId: user?.id ?? null,
            guestToken: user ? null : guestToken,
            status: "CONFIRMED",
            customerName: input.customer.name,
            customerEmail: input.customer.email,
            customerPhone: input.customer.phone,
            addressLine: input.customer.addressLine,
            city: input.customer.city,
            country: input.customer.country,
            postalCode: input.customer.postalCode,
            deliveryMethod: input.delivery,
            estimatedFrom: window.from,
            estimatedTo: window.to,
            subtotal: q.subtotal,
            discountTotal: q.promoDiscount,
            shippingTotal: q.shipping,
            total: q.total,
            promoCode: promoApplied,
            items: {
              create: q.lines.map((l) => {
                const item = items.find((i) => i.productId === l.productId)!;
                return {
                  productId: l.productId,
                  title: item.product.title,
                  thumbnail: item.product.thumbnail,
                  unitPrice: l.unitPrice,
                  quantity: l.quantity,
                  lineTotal: l.lineTotal,
                  category: item.product.category.slug,
                };
              }),
            },
            history: {
              create: [
                { status: "PENDING", note: "Demo order received", actor: "system" },
                { status: "CONFIRMED", note: "Simulated payment approved — no money moved", actor: "system" },
              ],
            },
            payment: {
              create: {
                method: input.payment.method,
                label: input.payment.holder ? `${PAYMENT_LABEL[input.payment.method]} · ${input.payment.holder}` : PAYMENT_LABEL[input.payment.method],
                amount: q.total,
              },
            },
          },
        });
        if (promoApplied) {
          const p = await tx.promoCode.findUniqueOrThrow({ where: { code: promoApplied } });
          await tx.promoCodeUsage.create({ data: { promoCodeId: p.id, orderId: created.id, userId: user?.id, amount: q.promoDiscount } });
        }
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { promoCode: null } });
        if (user) {
          await tx.notification.create({
            data: { userId: user.id, title: `Demo order ${created.number} confirmed`, body: "No payment was taken. Track its simulated journey in your orders.", href: `/account/orders/${created.id}` },
          });
        }
        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 },
    );

    await track({ type: "order_placed", userId: user?.id, meta: { total: q.total, items: q.itemCount } });
    if (user) {
      await awardXp(user.id, "first_order", "first", 150);
      await awardXp(user.id, "order", order.id, 40);
    }
    return { id: order.id, number: order.number, duplicate: false };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (again) return { id: again.id, number: again.number, duplicate: true };
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new HttpError(409, "Checkout collided with another update — please try again");
    }
    throw e;
  }
}

export async function changeOrderStatus(orderId: string, to: OrderStatus, actor: string, note = "") {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) throw new HttpError(404, "Order not found");
  if (!STATUS_FLOW[order.status].includes(to)) throw new HttpError(422, `Cannot move from ${STATUS_LABELS[order.status]} to ${STATUS_LABELS[to]}`);
  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { status: to } });
    await tx.orderStatusHistory.create({ data: { orderId, status: to, note: note || defaultNote(to), actor } });
    if (to === "CANCELLED" || to === "REFUNDED_SIMULATED") {
      for (const i of order.items) if (i.productId) await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
    }
    if (order.userId) {
      await tx.notification.create({
        data: { userId: order.userId, title: `Order ${order.number}: ${STATUS_LABELS[to]}`, body: note || defaultNote(to), href: `/account/orders/${order.id}` },
      });
    }
  });
}

function defaultNote(s: OrderStatus): string {
  switch (s) {
    case "PROCESSING": return "Our demo warehouse is preparing your items.";
    case "PACKED": return "Packed by a very diligent stickman.";
    case "SHIPPED_SIMULATED": return "Simulated shipment — no courier was dispatched.";
    case "DELIVERED_SIMULATED": return "Simulated delivery complete.";
    case "CANCELLED": return "Demo order cancelled. Nothing was charged.";
    case "REFUNDED_SIMULATED": return "Simulated refund — no money moves in demo mode.";
    default: return "";
  }
}
