import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog/catalog";
import { facets, searchProducts } from "@/server/catalog";
import { ProductQuerySchema } from "@/lib/validation";
import { getI18n } from "@/lib/prefs.server";
import { StickLoader } from "@/stickmen/scenes";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/search">): Promise<Metadata> {
  const q = (await props.searchParams).q;
  return { title: q ? `Search: ${String(q).slice(0, 40)}` : "Search", robots: { index: false } };
}

export default async function SearchPage() {
  const { t } = await getI18n();
  const q = ProductQuerySchema.parse({});
  const [initial, f] = await Promise.all([searchProducts(q), facets(q)]);
  return (
    <Suspense fallback={<StickLoader className="py-32" />}>
      <Catalog title={t("nav.search")} kicker={t("search.suggestions")} initial={{ ...initial, facets: f }} />
    </Suspense>
  );
}
