import { describe, expect, it } from "vitest";
import { quote, unitPrice, validatePromo, deliveryWindow, type PromoRule, type PricingLine } from "@/lib/pricing";

const line = (over: Partial<PricingLine> = {}): PricingLine => ({ productId: "p1", price: "100.00", discountPercent: "0", quantity: 1, categorySlug: "electronics", ...over });
const promo = (over: Partial<PromoRule> = {}): PromoRule => ({
  code: "TEST", type: "PERCENT", value: "10", startsAt: new Date("2020-01-01"), expiresAt: null, usageLimit: null, usedCount: 0, minOrderAmount: "0", categorySlugs: [], enabled: true, ...over,
});

describe("unitPrice", () => {
  it("applies discounts with half-up rounding to cents", () => {
    expect(unitPrice("19.99", "12.5").toFixed(2)).toBe("17.49");
    expect(unitPrice("0.10", "50").toFixed(2)).toBe("0.05");
  });
  it("clamps absurd discounts", () => {
    expect(unitPrice("100", "150").toFixed(2)).toBe("5.00");
    expect(unitPrice("100", "-20").toFixed(2)).toBe("100.00");
  });
  it("avoids binary float drift", () => {
    expect(quote([line({ price: "0.1", quantity: 3 })]).subtotal).toBe("0.30");
  });
});

describe("quote", () => {
  it("sums lines, savings and standard shipping", () => {
    const q = quote([line({ price: "40", discountPercent: "10", quantity: 2 })]);
    expect(q.subtotal).toBe("72.00");
    expect(q.originalSubtotal).toBe("80.00");
    expect(q.productSavings).toBe("8.00");
    expect(q.shipping).toBe("4.99");
    expect(q.total).toBe("76.99");
    expect(q.freeShippingRemaining).toBe("28.00");
  });
  it("gives free standard shipping from $100", () => {
    expect(quote([line({ price: "100" })]).shipping).toBe("0.00");
    expect(quote([line({ price: "100" })], "EXPRESS").shipping).toBe("14.99");
    expect(quote([line({ price: "10" })], "PICKUP").shipping).toBe("0.00");
  });
  it("clamps quantity to the per-line maximum and drops zero lines", () => {
    const q = quote([line({ quantity: 99 }), line({ productId: "p2", quantity: 0 })]);
    expect(q.lines).toHaveLength(1);
    expect(q.lines[0]!.quantity).toBe(10);
  });
  it("is empty-safe", () => {
    const q = quote([]);
    expect(q.total).toBe("0.00");
    expect(q.shipping).toBe("0.00");
  });
});

describe("promotions", () => {
  it("applies percentage discounts", () => {
    const q = quote([line({ price: "200" })], "STANDARD", promo({ value: "10" }));
    expect(q.promoDiscount).toBe("20.00");
    expect(q.total).toBe("180.00");
    expect(q.promo?.applied).toBe(true);
  });
  it("caps fixed discounts at the eligible subtotal", () => {
    const q = quote([line({ price: "30" })], "STANDARD", promo({ type: "FIXED", value: "50" }));
    expect(q.promoDiscount).toBe("30.00");
    expect(q.total).toBe("4.99");
  });
  it("free shipping zeroes any delivery method", () => {
    const q = quote([line({ price: "20" })], "EXPRESS", promo({ type: "FREE_SHIPPING", value: "0" }));
    expect(q.shipping).toBe("0.00");
    expect(q.total).toBe("20.00");
  });
  it("only discounts eligible categories", () => {
    const q = quote([line({ price: "100", categorySlug: "beauty" }), line({ productId: "p2", price: "100", categorySlug: "electronics" })], "STANDARD", promo({ value: "15", categorySlugs: ["beauty"] }));
    expect(q.promoDiscount).toBe("15.00");
  });
  it("rejects expired, disabled, future, exhausted and under-minimum codes", () => {
    const lines = [line({ price: "40" })];
    const now = new Date("2026-06-01");
    expect(validatePromo(promo({ expiresAt: new Date("2026-01-01") }), lines, now)).toEqual({ ok: false, error: "EXPIRED" });
    expect(validatePromo(promo({ enabled: false }), lines, now)).toEqual({ ok: false, error: "DISABLED" });
    expect(validatePromo(promo({ startsAt: new Date("2027-01-01") }), lines, now)).toEqual({ ok: false, error: "NOT_STARTED" });
    expect(validatePromo(promo({ usageLimit: 5, usedCount: 5 }), lines, now)).toEqual({ ok: false, error: "LIMIT_REACHED" });
    expect(validatePromo(promo({ minOrderAmount: "50" }), lines, now)).toEqual({ ok: false, error: "MIN_AMOUNT" });
    expect(validatePromo(promo({ categorySlugs: ["beauty"] }), lines, now)).toEqual({ ok: false, error: "NO_ELIGIBLE_ITEMS" });
    expect(validatePromo(null, lines, now)).toEqual({ ok: false, error: "NOT_FOUND" });
  });
  it("reports but does not apply an invalid code", () => {
    const q = quote([line({ price: "10" })], "STANDARD", promo({ minOrderAmount: "50" }));
    expect(q.promo).toMatchObject({ applied: false, error: "MIN_AMOUNT" });
    expect(q.promoDiscount).toBe("0.00");
  });
  it("never produces a negative total", () => {
    const q = quote([line({ price: "5" })], "PICKUP", promo({ type: "FIXED", value: "1000" }));
    expect(q.total).toBe("0.00");
  });
});

describe("deliveryWindow", () => {
  it("orders express before standard", () => {
    const from = new Date("2026-01-01T00:00:00Z");
    expect(deliveryWindow("EXPRESS", from).to.getTime()).toBeLessThan(deliveryWindow("STANDARD", from).to.getTime());
  });
});
