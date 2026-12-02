import { PrismaClient, type OrderStatus, type RoleKey } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS } from "../src/lib/auth/permissions";
import { ensureCategories, ensureProviders, importProducts, loadFallbackCatalog, syncProvider } from "../src/lib/catalog/sync";
import { PROVIDER_IDS } from "../src/lib/catalog/providers";
import { CONFIG_DEFAULTS, DEFAULT_STICKMEN, SECTION_KEYS } from "../src/lib/config/schema";
import { ACHIEVEMENTS } from "../src/lib/xp";
import { quote } from "../src/lib/pricing";

const db = new PrismaClient();
import { createHash } from "node:crypto";
// SHA-256 of the documented local-demo password (the plaintext is not kept in the repository).
const DEV_PASSWORD_SHA256 = "41c075792ca95d8f9bc25db96bdedd870b7b3f76aa10c7751ec517939ac85e09";
const isDevPassword = (pw: string) => createHash("sha256").update(pw).digest("hex") === DEV_PASSWORD_SHA256;

async function roles() {
  for (const [key, label] of Object.entries(PERMISSIONS)) {
    await db.permission.upsert({ where: { key }, create: { key, label }, update: { label } });
  }
  const perms = await db.permission.findMany();
  for (const key of Object.keys(ROLE_LABELS) as RoleKey[]) {
    const role = await db.role.upsert({
      where: { key },
      create: { key, name: ROLE_LABELS[key], description: `${ROLE_LABELS[key]} role` },
      update: { name: ROLE_LABELS[key] },
    });
    await db.rolePermission.deleteMany({ where: { roleId: role.id } });
    await db.rolePermission.createMany({
      data: ROLE_PERMISSIONS[key].map((p) => ({ roleId: role.id, permissionId: perms.find((x) => x.key === p)!.id })),
    });
  }
}

async function admin() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@nexora.demo").toLowerCase();
  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!password) throw new Error("ADMIN_INITIAL_PASSWORD is not set — refusing to create an administrator without one.");
  if (process.env.NODE_ENV === "production" && isDevPassword(password))
    throw new Error("The documented development password cannot be used in production. Set a unique ADMIN_INITIAL_PASSWORD.");
  const role = await db.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`• Admin ${email} already exists (password unchanged)`);
    return;
  }
  await db.user.create({ data: { email, name: "NEXORA Control", passwordHash: await hashPassword(password), roleId: role.id } });
  console.log(`• Created Super Admin ${email}`);
}

async function catalog() {
  await ensureCategories(db);
  await ensureProviders(db);
  let live = 0;
  for (const id of PROVIDER_IDS) {
    const r = await syncProvider(db, id, "seed", { timeoutMs: 12000, retries: 1 });
    console.log(`• Sync ${id}: ${r.status} (+${r.created} new, ${r.updated} updated, ${r.duplicates} duplicates) ${r.message}`);
    if (r.status !== "failed") live++;
  }
  if (live < PROVIDER_IDS.length) {
    const fallback = await loadFallbackCatalog();
    const r = await importProducts(db, fallback);
    console.log(`• Imported bundled fallback catalog: +${r.created} new, ${r.updated} refreshed`);
  }
  // Feature a handful of high-rated discounted products for the homepage.
  const top = await db.product.findMany({ orderBy: [{ rating: "desc" }], take: 10, select: { id: true } });
  await db.product.updateMany({ where: { id: { in: top.map((t) => t.id) } }, data: { featured: true } });
  for (const c of await db.category.findMany()) {
    const p = await db.product.findFirst({ where: { categoryId: c.id }, orderBy: { rating: "desc" } });
    if (p && !c.image) await db.category.update({ where: { id: c.id }, data: { image: p.thumbnail } });
  }
}

async function promos() {
  const in90 = new Date(Date.now() + 90 * 86_400_000);
  const codes = [
    { code: "NEXORA10", description: "10% off any demo order", type: "PERCENT", value: 10, minOrderAmount: 0, usageLimit: null },
    { code: "WELCOME20", description: "20% off demo orders over $50", type: "PERCENT", value: 20, minOrderAmount: 50, usageLimit: 500 },
    { code: "FREESHIP", description: "Free demo shipping on any delivery method", type: "FREE_SHIPPING", value: 0, minOrderAmount: 0, usageLimit: null },
    { code: "DEMO50", description: "$50 off demo orders over $200", type: "FIXED", value: 50, minOrderAmount: 200, usageLimit: 100 },
  ] as const;
  for (const c of codes) {
    await db.promoCode.upsert({
      where: { code: c.code },
      create: { ...c, usageLimit: c.usageLimit, expiresAt: in90 },
      update: {},
    });
  }
  await db.promoCode.upsert({
    where: { code: "GLOW15" },
    create: { code: "GLOW15", description: "15% off Beauty & Fragrances", type: "PERCENT", value: 15, categorySlugs: ["beauty", "fragrances"], expiresAt: in90 },
    update: {},
  });
}

async function cms() {
  for (const [key, value] of Object.entries(CONFIG_DEFAULTS)) {
    await db.siteConfiguration.upsert({ where: { key }, create: { key, value: value as object }, update: {} });
  }
  for (const [i, key] of SECTION_KEYS.entries()) {
    await db.homepageSection.upsert({ where: { key }, create: { key, label: key, sortOrder: i }, update: {} });
  }
  if ((await db.banner.count()) === 0) {
    await db.banner.createMany({
      data: [
        { message: "Use code WELCOME20 for 20% off your first demo order over $50", href: "/deals", tone: "mint", sortOrder: 0 },
        { message: "New: compare up to four products side by side", href: "/compare", tone: "violet", sortOrder: 1 },
      ],
    });
  }
  await db.stickmanConfiguration.upsert({ where: { id: "default" }, create: { id: "default", ...DEFAULT_STICKMEN }, update: {} });
  for (const a of ACHIEVEMENTS) {
    await db.achievement.upsert({
      where: { key: a.key },
      create: { key: a.key, name: a.name, description: a.description, icon: a.icon, xp: a.xp, hidden: !!a.hidden },
      update: { name: a.name, description: a.description, icon: a.icon },
    });
  }
}

/** Clearly flagged example activity so dashboards are not empty on first run. */
async function examples() {
  if ((await db.order.count({ where: { isSeeded: true } })) > 0) return;
  const role = await db.role.findUniqueOrThrow({ where: { key: "CUSTOMER" } });
  const names = ["Aziza Example", "Timur Example", "Lena Example", "Jasur Example", "Mia Example", "Bekzod Example"];
  const users = [];
  for (const [i, name] of names.entries()) {
    const email = `example${i + 1}@seed.nexora.demo`;
    users.push(
      await db.user.upsert({
        where: { email },
        create: {
          email,
          name,
          isSeeded: true,
          roleId: role.id,
          // Seeded example accounts cannot be signed into: the hash is not a valid scrypt record.
          passwordHash: "disabled",
          createdAt: new Date(Date.now() - (60 - i * 9) * 86_400_000),
        },
        update: {},
      }),
    );
  }
  const products = await db.product.findMany({ take: 60, orderBy: { rating: "desc" }, include: { category: true } });
  const statuses: OrderStatus[] = ["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED_SIMULATED", "DELIVERED_SIMULATED", "DELIVERED_SIMULATED", "CANCELLED"];
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let n = 0; n < 28; n++) {
    const user = users[Math.floor(rnd() * users.length)]!;
    const picks = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => products[Math.floor(rnd() * products.length)]!);
    const unique = [...new Map(picks.map((p) => [p.id, p])).values()];
    const lines = unique.map((p) => ({ productId: p.id, price: p.price.toString(), discountPercent: p.discountPercent.toString(), quantity: 1 + Math.floor(rnd() * 2), categorySlug: p.category.slug }));
    const q = quote(lines, "STANDARD");
    const createdAt = new Date(Date.now() - Math.floor(rnd() * 80) * 86_400_000 - Math.floor(rnd() * 86_400_000));
    const status = statuses[Math.floor(rnd() * statuses.length)]!;
    await db.order.create({
      data: {
        number: `NX-SEED-${String(n + 1).padStart(4, "0")}`,
        idempotencyKey: `seed-${n}`,
        userId: user.id,
        status,
        isSeeded: true,
        customerName: user.name,
        customerEmail: user.email,
        customerPhone: "+998 00 000 00 00",
        addressLine: "1 Example Street",
        city: "Tashkent",
        country: "Uzbekistan",
        postalCode: "100000",
        deliveryMethod: "STANDARD",
        estimatedFrom: new Date(createdAt.getTime() + 3 * 86_400_000),
        estimatedTo: new Date(createdAt.getTime() + 6 * 86_400_000),
        subtotal: q.subtotal,
        discountTotal: q.promoDiscount,
        shippingTotal: q.shipping,
        total: q.total,
        createdAt,
        items: {
          create: q.lines.map((l) => {
            const p = unique.find((u) => u.id === l.productId)!;
            return { productId: p.id, title: p.title, thumbnail: p.thumbnail, unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal, category: p.category.slug };
          }),
        },
        history: { create: [{ status: "CONFIRMED", note: "Seeded example order", actor: "seed", createdAt }, ...(status !== "CONFIRMED" ? [{ status, note: "Seeded example", actor: "seed", createdAt }] : [])] },
        payment: { create: { method: "DEMO_CARD", label: "NEXORA Demo Card •••• 0000", amount: q.total } },
      },
    });
    await db.analyticsEvent.create({ data: { type: "order_placed", userId: user.id, isSeeded: true, createdAt, meta: { total: q.total } } });
    for (const p of unique) {
      await db.analyticsEvent.createMany({
        data: [
          { type: "product_view", userId: user.id, productId: p.id, category: p.category.slug, isSeeded: true, createdAt },
          { type: "add_to_cart", userId: user.id, productId: p.id, category: p.category.slug, isSeeded: true, createdAt },
        ],
      });
    }
    await db.analyticsEvent.create({ data: { type: "checkout_start", userId: user.id, isSeeded: true, createdAt } });
  }
  // A few abandoned carts so the abandonment metric has seeded context.
  for (let n = 0; n < 9; n++) {
    const createdAt = new Date(Date.now() - Math.floor(rnd() * 60) * 86_400_000);
    await db.analyticsEvent.create({ data: { type: "add_to_cart", isSeeded: true, createdAt, productId: products[n]!.id, category: products[n]!.category.slug } });
  }
  for (const u of users) await db.analyticsEvent.create({ data: { type: "register", userId: u.id, isSeeded: true, createdAt: u.createdAt } });
  console.log("• Seeded 28 example orders (flagged isSeeded, labelled in admin)");
}

async function main() {
  await roles();
  await admin();
  await cms();
  await promos();
  await catalog();
  await examples();
  console.log("✔ Seed complete");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
