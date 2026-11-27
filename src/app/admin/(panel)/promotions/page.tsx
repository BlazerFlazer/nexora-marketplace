import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";
import { PromoManager } from "@/components/admin/promo-manager";
import { CATEGORIES } from "@/lib/catalog/taxonomy";

export const metadata = { title: "Promotions" };

export default async function AdminPromotions() {
  await pageAdmin("promotions.manage");
  const [promos, banners] = await Promise.all([db.promoCode.findMany({ orderBy: { createdAt: "desc" } }), db.banner.findMany({ orderBy: { sortOrder: "asc" } })]);
  return (
    <div>
      <PageHead title="Promotions" sub="Codes are validated only on the server at cart and checkout time. Usage counts increase atomically inside the order transaction." />
      <PromoManager
        promos={promos.map((p) => ({ id: p.id, code: p.code, description: p.description, type: p.type, value: Number(p.value), startsAt: p.startsAt.toISOString(), expiresAt: p.expiresAt?.toISOString() ?? null, usageLimit: p.usageLimit, usedCount: p.usedCount, minOrderAmount: Number(p.minOrderAmount), categorySlugs: p.categorySlugs, enabled: p.enabled }))}
        banners={banners.map((b) => ({ id: b.id, message: b.message, href: b.href, tone: b.tone, active: b.active, startsAt: b.startsAt?.toISOString() ?? null, endsAt: b.endsAt?.toISOString() ?? null, sortOrder: b.sortOrder }))}
        categories={CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }))}
      />
    </div>
  );
}
