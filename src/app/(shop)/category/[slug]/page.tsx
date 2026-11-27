import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog/catalog";
import { facets, searchProducts } from "@/server/catalog";
import { ProductQuerySchema } from "@/lib/validation";
import { categoryDef } from "@/lib/catalog/taxonomy";
import { StickLoader } from "@/stickmen/scenes";
import { CategoryXp } from "@/components/catalog/category-xp";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: PageProps<"/category/[slug]">): Promise<Metadata> {
  const c = categoryDef((await props.params).slug);
  return c ? { title: c.name, description: c.description } : {};
}

export default async function CategoryPage(props: PageProps<"/category/[slug]">) {
  const { slug } = await props.params;
  const c = categoryDef(slug);
  if (!c) notFound();
  const q = ProductQuerySchema.parse({ category: slug });
  const [initial, f] = await Promise.all([searchProducts(q), facets(q)]);
  return (
    <>
      <CategoryXp slug={slug} />
      <div className="relative overflow-hidden">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full opacity-20 blur-3xl" style={{ background: c.accent }} aria-hidden />
        <Suspense fallback={<StickLoader className="py-32" />}>
          <Catalog title={c.name} kicker={c.description} fixedCategory={slug} initial={{ ...initial, facets: f }} />
        </Suspense>
      </div>
    </>
  );
}
