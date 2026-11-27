import Decimal from "decimal.js";

/**
 * Pure, decimal-safe pricing engine. Used by the server for every cart, checkout and order
 * calculation. The client only ever displays numbers that came back from these functions.
 */

export type DeliveryMethod = "STANDARD" | "EXPRESS" | "PICKUP";
export type PromoType = "PERCENT" | "FIXED" | "FREE_SHIPPING";

export interface PricingLine {
  productId: string;
  price: Decimal.Value;
  discountPercent: Decimal.Value;
  quantity: number;
  categorySlug: string;
}

export interface PromoRule {
  code: string;
  type: PromoType;
  value: Decimal.Value;
  startsAt: Date;
  expiresAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  minOrderAmount: Decimal.Value;
  categorySlugs: string[];
  enabled: boolean;
}

export const SHIPPING_RATES: Record<DeliveryMethod, Decimal> = {
  STANDARD: new Decimal("4.99"),
  EXPRESS: new Decimal("14.99"),
  PICKUP: new Decimal("0"),
};
export const FREE_STANDARD_SHIPPING_OVER = new Decimal("100");
export const MAX_LINE_QUANTITY = 10;

const round = (d: Decimal) => d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export function unitPrice(price: Decimal.Value, discountPercent: Decimal.Value): Decimal {
  const pct = Decimal.min(Decimal.max(new Decimal(discountPercent), 0), 95);
  return round(new Decimal(price).mul(new Decimal(100).minus(pct)).div(100));
}

export type PromoError =
  | "NOT_FOUND"
  | "DISABLED"
  | "NOT_STARTED"
  | "EXPIRED"
  | "LIMIT_REACHED"
  | "MIN_AMOUNT"
  | "NO_ELIGIBLE_ITEMS";

export function validatePromo(
  promo: PromoRule | null,
  lines: PricingLine[],
  now = new Date(),
): { ok: true } | { ok: false; error: PromoError } {
  if (!promo) return { ok: false, error: "NOT_FOUND" };
  if (!promo.enabled) return { ok: false, error: "DISABLED" };
  if (promo.startsAt > now) return { ok: false, error: "NOT_STARTED" };
  if (promo.expiresAt && promo.expiresAt < now) return { ok: false, error: "EXPIRED" };
  if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit)
    return { ok: false, error: "LIMIT_REACHED" };
  const subtotal = lines.reduce(
    (s, l) => s.plus(unitPrice(l.price, l.discountPercent).mul(l.quantity)),
    new Decimal(0),
  );
  if (subtotal.lessThan(promo.minOrderAmount)) return { ok: false, error: "MIN_AMOUNT" };
  if (promo.categorySlugs.length && !lines.some((l) => promo.categorySlugs.includes(l.categorySlug)))
    return { ok: false, error: "NO_ELIGIBLE_ITEMS" };
  return { ok: true };
}

export interface Quote {
  lines: { productId: string; unitPrice: string; quantity: number; lineTotal: string; originalLineTotal: string }[];
  itemCount: number;
  originalSubtotal: string;
  productSavings: string;
  subtotal: string;
  promoDiscount: string;
  shipping: string;
  total: string;
  promo: { code: string; type: PromoType; applied: boolean; error?: PromoError } | null;
  freeShippingRemaining: string;
}

export function quote(
  lines: PricingLine[],
  delivery: DeliveryMethod = "STANDARD",
  promo: PromoRule | null = null,
  now = new Date(),
): Quote {
  const priced = lines
    .filter((l) => l.quantity > 0)
    .map((l) => {
      const qty = Math.min(Math.max(Math.trunc(l.quantity), 1), MAX_LINE_QUANTITY);
      const u = unitPrice(l.price, l.discountPercent);
      return {
        ...l,
        quantity: qty,
        unit: u,
        line: round(u.mul(qty)),
        original: round(new Decimal(l.price).mul(qty)),
      };
    });

  const subtotal = priced.reduce((s, l) => s.plus(l.line), new Decimal(0));
  const originalSubtotal = priced.reduce((s, l) => s.plus(l.original), new Decimal(0));

  let shipping = SHIPPING_RATES[delivery];
  if (delivery === "STANDARD" && subtotal.greaterThanOrEqualTo(FREE_STANDARD_SHIPPING_OVER)) shipping = new Decimal(0);
  if (priced.length === 0) shipping = new Decimal(0);

  let promoDiscount = new Decimal(0);
  let promoResult: Quote["promo"] = null;
  if (promo) {
    const v = validatePromo(promo, priced, now);
    if (!v.ok) {
      promoResult = { code: promo.code, type: promo.type, applied: false, error: v.error };
    } else {
      const eligible = promo.categorySlugs.length
        ? priced.filter((l) => promo.categorySlugs.includes(l.categorySlug)).reduce((s, l) => s.plus(l.line), new Decimal(0))
        : subtotal;
      if (promo.type === "PERCENT") {
        const pct = Decimal.min(Decimal.max(new Decimal(promo.value), 0), 100);
        promoDiscount = round(eligible.mul(pct).div(100));
      } else if (promo.type === "FIXED") {
        promoDiscount = round(Decimal.min(new Decimal(promo.value), eligible));
      } else {
        shipping = new Decimal(0);
      }
      promoResult = { code: promo.code, type: promo.type, applied: true };
    }
  }

  const total = Decimal.max(subtotal.minus(promoDiscount).plus(shipping), 0);
  const remaining = Decimal.max(FREE_STANDARD_SHIPPING_OVER.minus(subtotal), 0);

  return {
    lines: priced.map((l) => ({
      productId: l.productId,
      unitPrice: l.unit.toFixed(2),
      quantity: l.quantity,
      lineTotal: l.line.toFixed(2),
      originalLineTotal: l.original.toFixed(2),
    })),
    itemCount: priced.reduce((s, l) => s + l.quantity, 0),
    originalSubtotal: originalSubtotal.toFixed(2),
    productSavings: round(originalSubtotal.minus(subtotal)).toFixed(2),
    subtotal: subtotal.toFixed(2),
    promoDiscount: promoDiscount.toFixed(2),
    shipping: shipping.toFixed(2),
    total: round(total).toFixed(2),
    promo: promoResult,
    freeShippingRemaining: remaining.toFixed(2),
  };
}

export function deliveryWindow(method: DeliveryMethod, from = new Date()): { from: Date; to: Date } {
  const days = method === "EXPRESS" ? [1, 2] : method === "PICKUP" ? [0, 1] : [3, 6];
  const d = (n: number) => new Date(from.getTime() + n * 86_400_000);
  return { from: d(days[0]), to: d(days[1]) };
}
