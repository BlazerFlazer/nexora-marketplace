import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";
import { BrandManager } from "@/components/admin/brand-manager";

export const metadata = { title: "Brands" };

export default async function AdminBrands() {
  await pageAdmin("catalog.manage");
  const brands = await db.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <div>
      <PageHead title="Brands" sub={`${brands.length} brands. Brands still used by products can't be deleted.`} />
      <BrandManager brands={brands.map((b) => ({ id: b.id, name: b.name, slug: b.slug, count: b._count.products }))} />
    </div>
  );
}
