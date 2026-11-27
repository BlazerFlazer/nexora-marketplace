import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";
import { CategoryEditor } from "@/components/admin/category-editor";

export const metadata = { title: "Categories" };

export default async function AdminCategories() {
  await pageAdmin("catalog.manage");
  const cats = await db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <div>
      <PageHead title="Categories" sub="The twelve storefront worlds. Product assignment comes from the provider mapping (src/lib/catalog/taxonomy.ts) or manual edits." />
      <div className="grid gap-3 lg:grid-cols-2">
        {cats.map((c) => (
          <CategoryEditor key={c.id} c={{ id: c.id, slug: c.slug, name: c.name, description: c.description, accent: c.accent, featured: c.featured, sortOrder: c.sortOrder, image: c.image, count: c._count.products }} />
        ))}
      </div>
    </div>
  );
}
