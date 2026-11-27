import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";

export const metadata = { title: "Edit product" };

export default async function EditProduct(props: PageProps<"/admin/products/[id]">) {
  await pageAdmin("catalog.manage");
  const { id } = await props.params;
  const [p, categories, brands] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { images: { orderBy: { sortOrder: "asc" } }, specs: { orderBy: { sortOrder: "asc" } }, brand: true, model3d: true } }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.brand.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
  ]);
  if (!p) notFound();
  return (
    <div>
      <PageHead title={p.title} sub={`Last synced ${p.lastSyncedAt ? p.lastSyncedAt.toLocaleString() : "never (manual)"} · ${p.viewCount} views · external id ${p.externalId ?? "—"}`} />
      <ProductForm
        id={p.id}
        slug={p.slug}
        source={p.source}
        overrides={p.overriddenFields}
        categories={categories}
        brands={brands.map((b) => b.name)}
        initial={{
          title: p.title, description: p.description, price: Number(p.price), discountPercent: Number(p.discountPercent), stock: p.stock, sku: p.sku ?? "",
          thumbnail: p.thumbnail, images: p.images.map((i) => i.url), categoryId: p.categoryId, brand: p.brand?.name ?? "", featured: p.featured, visible: p.visible,
          status: p.status, specs: p.specs.map((s) => ({ label: s.label, value: s.value })), modelUrl: p.model3d?.url ?? "", modelAuthentic: p.model3d?.authentic ?? false,
        }}
      />
    </div>
  );
}
