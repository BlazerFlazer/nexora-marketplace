import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead, aPrimary } from "@/components/admin/ui";
import { ProductTable } from "@/components/admin/product-table";

export const metadata = { title: "Products" };

export default async function AdminProducts(props: PageProps<"/admin/products">) {
  await pageAdmin("catalog.manage");
  const sp = await props.searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = str("q").trim().slice(0, 80);
  const status = str("status");
  const source = str("source");
  const category = str("category");
  const page = Math.max(1, Number(str("page")) || 1);
  const per = 25;

  const where: Prisma.ProductWhereInput = {
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }, { brand: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(["ACTIVE", "DRAFT", "ARCHIVED"].includes(status) ? { status: status as "ACTIVE" } : {}),
    ...(source === "imported" ? { source: { in: ["DUMMYJSON", "FAKESTORE", "LOCAL"] } } : source === "manual" ? { source: "MANUAL" } : {}),
    ...(category ? { category: { slug: category } } : {}),
  };
  const [rows, total, categories] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * per,
      take: per,
      select: { id: true, slug: true, title: true, thumbnail: true, price: true, discountPercent: true, stock: true, status: true, visible: true, featured: true, source: true, overriddenFields: true, category: { select: { name: true } }, brand: { select: { name: true } } },
    }),
    db.product.count({ where }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);

  return (
    <div>
      <PageHead
        title="Products"
        sub="Imported products sync from their provider; any field you edit is locked as an override so a later sync won't overwrite it."
        actions={<Link href="/admin/products/new" className={aPrimary}><Plus className="h-4 w-4" /> New product</Link>}
      />
      <ProductTable
        rows={rows.map((r) => ({ ...r, price: Number(r.price), discountPercent: Number(r.discountPercent), category: r.category.name, brand: r.brand?.name ?? null }))}
        total={total}
        page={page}
        per={per}
        categories={categories}
        filters={{ q, status, source, category }}
      />
    </div>
  );
}
