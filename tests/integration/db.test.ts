import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { ensureCategories, importProducts } from "@/lib/catalog/sync";
import type { NormalizedProduct } from "@/lib/catalog/providers";
import { setUserRole, setUserStatus } from "@/server/admin-users";
import { changeOrderStatus } from "@/server/orders";
import type { SessionUser } from "@/lib/auth/session";
import { db as appDb } from "@/lib/db";

/**
 * Runs against the isolated `nexora_test` database (see tests/setup.ts).
 * Prepare once with:  DATABASE_URL=...nexora_test pnpm prisma migrate deploy
 */
const db = new PrismaClient();

const product = (over: Partial<NormalizedProduct> = {}): NormalizedProduct => ({
  source: "DUMMYJSON", externalId: "1", slug: "test-phone-dj1", title: "Test Phone", description: "A phone", price: 100, discountPercent: 10, rating: 4.5,
  reviewCount: 1, stock: 5, sku: "T1", brand: "Testco", categorySlug: "smartphones", thumbnail: "https://cdn.dummyjson.com/t.webp",
  images: ["https://cdn.dummyjson.com/1.webp"], specs: [{ label: "Brand", value: "Testco" }], reviews: [{ author: "A", rating: 5, comment: "ok", date: "2024-01-01T00:00:00Z" }],
  ...over,
});

async function wipe() {
  await db.$executeRawUnsafe(`TRUNCATE "AdminAuditLog","AnalyticsEvent","Notification","OrderStatusHistory","DemoPayment","PromoCodeUsage","OrderItem","Order","CartItem","Cart","WishlistItem","Wishlist","RecentlyViewed","XPEvent","UserAchievement","Session","DemoAddress","User","RolePermission","Role","ProductReview","ProductSpecification","ProductImage","ProductModel","Product","Brand","Category","SynchronizationLog","APIProvider","PromoCode" CASCADE`);
}

const roles: Record<string, string> = {};

beforeAll(async () => {
  await wipe();
  for (const key of ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER", "SUPPORT_MODERATOR", "CUSTOMER"] as const) {
    roles[key] = (await db.role.create({ data: { key, name: key, description: key } })).id;
  }
  await ensureCategories(db);
});

afterAll(async () => {
  await db.$disconnect();
  await appDb.$disconnect();
});

describe("product synchronization", () => {
  it("creates products with images, specs, reviews and brand", async () => {
    const r = await importProducts(db, [product()]);
    expect(r).toMatchObject({ created: 1, updated: 0 });
    const p = await db.product.findFirstOrThrow({ where: { externalId: "1" }, include: { images: true, specs: true, reviews: true, brand: true, category: true } });
    expect(p.category.slug).toBe("smartphones");
    expect(p.brand?.name).toBe("Testco");
    expect(p.images).toHaveLength(1);
    expect(p.reviews).toHaveLength(1);
  });

  it("updates on re-sync but never overwrites admin overrides", async () => {
    await db.product.updateMany({ where: { externalId: "1" }, data: { price: 79, overriddenFields: ["price"] } });
    const r = await importProducts(db, [product({ price: 120, title: "Test Phone 2" })]);
    expect(r.updated).toBe(1);
    const p = await db.product.findFirstOrThrow({ where: { externalId: "1" } });
    expect(Number(p.price)).toBe(79); // override kept
    expect(p.title).toBe("Test Phone 2"); // non-overridden field synced
  });

  it("keeps finalPrice (sort/filter key) in sync via trigger on every write path", async () => {
    const p = await db.product.findFirstOrThrow({ where: { externalId: "1" } });
    expect(p.finalPrice.toFixed(2)).toBe("71.10"); // 79 − 10%
    await db.$executeRaw`UPDATE "Product" SET "discountPercent" = 50 WHERE id = ${p.id}`;
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).finalPrice.toFixed(2)).toBe("39.50");
    await db.product.update({ where: { id: p.id }, data: { discountPercent: 10 } });
  });

  it("skips cross-provider duplicates by fingerprint", async () => {
    const r = await importProducts(db, [product({ source: "FAKESTORE", externalId: "99", slug: "dup-fs99", title: "Phone Test" })]);
    expect(r.duplicates).toBe(1);
    expect(await db.product.count()).toBe(1);
  });
});

describe("account guards", () => {
  const actor = (id: string, role: SessionUser["role"]): SessionUser => ({ id, role, email: "x", name: "x", xp: 0, locale: "en", currency: "USD", theme: "dark", stickmenOn: true, reducedMotion: false });

  it("protects the last Super Admin from demotion and suspension", async () => {
    const sa = await db.user.create({ data: { email: "sa@test.dev", name: "SA", passwordHash: "x", roleId: roles.SUPER_ADMIN! } });
    await expect(setUserRole(actor(sa.id, "SUPER_ADMIN"), sa.id, "ADMIN")).rejects.toThrow(/last active Super Admin/);
    const other = await db.user.create({ data: { email: "admin@test.dev", name: "Ad", passwordHash: "x", roleId: roles.ADMIN! } });
    await expect(setUserStatus(actor(other.id, "ADMIN"), sa.id, "SUSPENDED")).rejects.toThrow(/Only a Super Admin/);
    await expect(setUserRole(actor(other.id, "ADMIN"), other.id, "SUPER_ADMIN")).rejects.toThrow(/can't assign/);
  });

  it("suspending a user revokes their sessions", async () => {
    const sa = await db.user.findUniqueOrThrow({ where: { email: "sa@test.dev" } });
    const c = await db.user.create({ data: { email: "c@test.dev", name: "C", passwordHash: "x", roleId: roles.CUSTOMER! } });
    await db.session.create({ data: { tokenHash: "h1", userId: c.id, expiresAt: new Date(Date.now() + 1e6) } });
    await setUserStatus(actor(sa.id, "SUPER_ADMIN"), c.id, "SUSPENDED");
    expect(await db.session.count({ where: { userId: c.id } })).toBe(0);
  });
});

describe("order status workflow", () => {
  it("enforces transitions, records history, restocks on cancel and notifies the customer", async () => {
    const c = await db.user.findUniqueOrThrow({ where: { email: "c@test.dev" } });
    const p = await db.product.findFirstOrThrow();
    const o = await db.order.create({
      data: {
        number: "NX-TEST-1", idempotencyKey: crypto.randomUUID(), userId: c.id, status: "CONFIRMED", customerName: "N", customerEmail: "n@example.com", customerPhone: "1",
        addressLine: "a", city: "b", country: "c", postalCode: "d", deliveryMethod: "STANDARD", estimatedFrom: new Date(), estimatedTo: new Date(),
        subtotal: 10, discountTotal: 0, shippingTotal: 0, total: 10, items: { create: { productId: p.id, title: p.title, thumbnail: p.thumbnail, unitPrice: 10, quantity: 2, lineTotal: 20, category: "smartphones" } },
      },
    });
    await expect(changeOrderStatus(o.id, "DELIVERED_SIMULATED", "test")).rejects.toThrow(/Cannot move/);
    await changeOrderStatus(o.id, "PROCESSING", "test");
    const before = (await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock;
    await changeOrderStatus(o.id, "CANCELLED", "test", "Changed mind");
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(before + 2);
    expect(await db.orderStatusHistory.count({ where: { orderId: o.id } })).toBe(2);
    expect(await db.notification.count({ where: { userId: c.id } })).toBe(2);
    await expect(changeOrderStatus(o.id, "CONFIRMED", "test")).rejects.toThrow();
  });

  it("idempotency keys are unique at the database level", async () => {
    const o = await db.order.findFirstOrThrow({ where: { number: "NX-TEST-1" } });
    await expect(
      db.order.create({ data: { ...o, id: undefined, number: "NX-TEST-2", subtotal: 1, discountTotal: 0, shippingTotal: 0, total: 1 } as never }),
    ).rejects.toThrow(/Unique constraint/);
  });
});
