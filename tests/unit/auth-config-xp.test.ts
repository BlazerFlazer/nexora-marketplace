import { describe, expect, it } from "vitest";
import { can, canAssignRole, ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { RegisterSchema, CheckoutSchema } from "@/lib/validation";
import { HomepageSchema, StickmanSchema, BrandingSchema, DEFAULT_HOMEPAGE, DEFAULT_STICKMEN, DEFAULT_BRANDING } from "@/lib/config/schema";
import { earnedAchievements, levelFor, levelProgress } from "@/lib/xp";
import { translate, DICTIONARIES } from "@/lib/i18n/dictionaries";
import { formatMoney } from "@/lib/i18n/currency";
import { parsePrefs, serializePrefs } from "@/lib/prefs";

describe("password hashing", () => {
  it("hashes with scrypt and verifies", async () => {
    const h = await hashPassword("Correct-Horse-Battery-9!");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("Correct-Horse-Battery-9!", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
    expect(await hashPassword("same")).not.toBe(await hashPassword("same")); // salted
  });
  it("rejects malformed stored hashes", async () => {
    expect(await verifyPassword("x", "disabled")).toBe(false);
  });
});

describe("role-based access", () => {
  it("customers have no admin permissions", () => {
    expect(ROLE_PERMISSIONS.CUSTOMER).toHaveLength(0);
    expect(can("CUSTOMER", "analytics.view")).toBe(false);
  });
  it("scopes staff roles", () => {
    expect(can("CONTENT_MANAGER", "content.manage")).toBe(true);
    expect(can("CONTENT_MANAGER", "orders.manage")).toBe(false);
    expect(can("SUPPORT_MODERATOR", "orders.manage")).toBe(true);
    expect(can("SUPPORT_MODERATOR", "catalog.manage")).toBe(false);
  });
  it("only a Super Admin can grant or revoke Super Admin", () => {
    expect(canAssignRole("ADMIN", "CUSTOMER", "CONTENT_MANAGER")).toBe(true);
    expect(canAssignRole("ADMIN", "CUSTOMER", "SUPER_ADMIN")).toBe(false);
    expect(canAssignRole("ADMIN", "SUPER_ADMIN", "ADMIN")).toBe(false);
    expect(canAssignRole("SUPER_ADMIN", "ADMIN", "SUPER_ADMIN")).toBe(true);
    expect(canAssignRole("SUPPORT_MODERATOR", "CUSTOMER", "ADMIN")).toBe(false);
  });
});

describe("validation", () => {
  it("enforces password strength on registration", () => {
    expect(RegisterSchema.safeParse({ name: "Ann", email: "a@b.co", password: "short" }).success).toBe(false);
    expect(RegisterSchema.safeParse({ name: "Ann", email: "a@b.co", password: "LongEnough123" }).success).toBe(true);
  });
  it("checkout accepts no card data fields", () => {
    const base = { idempotencyKey: crypto.randomUUID(), delivery: "STANDARD", customer: { name: "N", email: "n@example.com", phone: "+998 00", addressLine: "1 St", city: "T", country: "U", postalCode: "1" } };
    const parsed = CheckoutSchema.parse({ ...base, payment: { method: "DEMO_CARD", holder: "Nova", cardNumber: "4111111111111111", cvv: "123" } });
    expect(parsed.payment).toEqual({ method: "DEMO_CARD", holder: "Nova" }); // unknown keys stripped
  });
});

describe("CMS & Living World schemas", () => {
  it("defaults are valid", () => {
    expect(HomepageSchema.parse(DEFAULT_HOMEPAGE)).toBeTruthy();
    expect(StickmanSchema.parse(DEFAULT_STICKMEN)).toBeTruthy();
    expect(BrandingSchema.parse(DEFAULT_BRANDING)).toBeTruthy();
  });
  it("rejects duplicate sections and out-of-range stickman settings", () => {
    expect(HomepageSchema.safeParse({ ...DEFAULT_HOMEPAGE, sections: [{ key: "hero", visible: true }, { key: "hero", visible: false }] }).success).toBe(false);
    expect(StickmanSchema.safeParse({ ...DEFAULT_STICKMEN, detectionRadius: 5000 }).success).toBe(false);
    expect(StickmanSchema.safeParse({ ...DEFAULT_STICKMEN, color: "red" }).success).toBe(false);
  });
});

describe("NEXORA XP", () => {
  it("levels grow quadratically", () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(50)).toBe(2);
    expect(levelFor(200)).toBe(3);
    expect(levelProgress(75)).toMatchObject({ level: 2, current: 25, needed: 150 });
  });
  it("evaluates achievement rules", () => {
    const base = { categories: [], wishlistCount: 0, compares: 0, orders: 0, stickmen: 0, profileComplete: false, xp: 0 };
    expect(earnedAchievements(base)).toEqual([]);
    expect(earnedAchievements({ ...base, categories: ["electronics", "smartphones", "gaming"] })).toEqual(expect.arrayContaining(["first-explorer", "tech-enthusiast"]));
    expect(earnedAchievements({ ...base, stickmen: 3, orders: 1 })).toEqual(expect.arrayContaining(["stickman-hunter", "first-demo-order"]));
  });
});

describe("i18n & currency", () => {
  it("every locale defines every key", () => {
    const keys = Object.keys(DICTIONARIES.en);
    for (const l of ["ru", "uz"] as const) expect(Object.keys(DICTIONARIES[l]).sort()).toEqual(keys.sort());
  });
  it("interpolates and falls back", () => {
    expect(translate("ru", "catalog.results", { n: 5 })).toBe("Товаров: 5");
    expect(translate("uz", "product.lowStock", { n: 2 })).toContain("2");
  });
  it("converts at demo rates", () => {
    const rates = { UZS: 12000, EUR: 0.9 };
    expect(formatMoney(10, "USD", rates)).toBe("$10.00");
    expect(formatMoney(10, "EUR", rates)).toContain("9.00");
    expect(formatMoney(10, "UZS", rates).replace(/\D/g, "")).toBe("120000");
  });
  it("round-trips preference cookies and tolerates garbage", () => {
    const p = { locale: "ru", currency: "UZS", theme: "light", motion: "reduced", stickmen: false } as const;
    expect(parsePrefs(serializePrefs(p))).toEqual(p);
    expect(parsePrefs("%%%not-json").locale).toBe("en");
  });
});
