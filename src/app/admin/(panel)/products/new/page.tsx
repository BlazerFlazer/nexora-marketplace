import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";

export const metadata = { title: "New product" };

export default async function NewProduct() {
  await pageAdmin("catalog.manage");
  const [categories, brands] = await Promise.all([db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }), db.brand.findMany({ orderBy: { name: "asc" }, select: { name: true } })]);
  return (
    <div>
      <PageHead title="New product" sub="Manually created products are never touched by provider synchronization." />
      <ProductForm
        categories={categories}
        brands={brands.map((b) => b.name)}
        initial={{ title: "", description: "", price: 49, discountPercent: 0, stock: 20, sku: "", thumbnail: "", images: [], categoryId: categories[0]?.id ?? "", brand: "", featured: false, visible: true, status: "DRAFT", specs: [], modelUrl: "", modelAuthentic: false }}
      />
    </div>
  );
}
