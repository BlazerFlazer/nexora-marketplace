import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog/catalog";
import { RecentRail, ProductRail } from "@/components/catalog/recent-rail";
import { facets, searchProducts, trending } from "@/server/catalog";
import { ProductQuerySchema } from "@/lib/validation";
import { getI18n } from "@/lib/prefs.server";
import { StickLoader } from "@/stickmen/scenes";

export const metadata: Metadata = { title: "Marketplace", description: "Browse every product synced from the demo catalog providers." };
export const dynamic = "force-dynamic";

export default async function MarketplacePage() {
  const { t } = await getI18n();
  const q = ProductQuerySchema.parse({});
  const [initial, f, trend] = await Promise.all([searchProducts(q), facets(q), trending(10)]);
  return (
    <>
      <Suspense fallback={<StickLoader className="py-32" />}>
        <Catalog title={t("catalog.title")} kicker={t("nav.marketplace")} initial={{ ...initial, facets: f }} />
      </Suspense>
      <RecentRail />
      <ProductRail items={trend} kicker="Recommended" title="Picked for momentum" />
    </>
  );
}
