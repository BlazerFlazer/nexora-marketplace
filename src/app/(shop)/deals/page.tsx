import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog/catalog";
import { facets, searchProducts } from "@/server/catalog";
import { ProductQuerySchema } from "@/lib/validation";
import { getI18n } from "@/lib/prefs.server";
import { StickLoader } from "@/stickmen/scenes";

export const metadata: Metadata = { title: "Deals", description: "Discounted products from the demo catalog." };
export const dynamic = "force-dynamic";

export default async function DealsPage() {
  const { t } = await getI18n();
  const q = ProductQuerySchema.parse({ discount: "1", sort: "featured" });
  const [initial, f] = await Promise.all([searchProducts(q), facets(q)]);
  return (
    <Suspense fallback={<StickLoader className="py-32" />}>
      <Catalog title={t("home.deals")} kicker={t("nav.deals")} initial={{ ...initial, facets: f }} presetDiscount />
    </Suspense>
  );
}
