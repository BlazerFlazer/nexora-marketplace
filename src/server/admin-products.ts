import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { HttpError } from "@/lib/api";

/** Image hosts next/image is configured for. Admin-entered URLs must use one of them. */
export const IMAGE_HOSTS = ["cdn.dummyjson.com", "dummyjson.com", "fakestoreapi.com", "images.unsplash.com"];

const imageUrl = z
  .string()
  .trim()
  .url()
  .refine((u) => u.startsWith("https://") && IMAGE_HOSTS.includes(new URL(u).hostname), `Images must be https URLs on: ${IMAGE_HOSTS.join(", ")}`);

const modelUrl = z
  .string()
  .trim()
  .url()
  .refine((u) => u.startsWith("https://") && /\.(glb|gltf)(\?.*)?$/i.test(u), "3D models must be https .glb or .gltf URLs");

export const ProductInput = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(4000),
  price: z.coerce.number().min(0).max(1_000_000),
  discountPercent: z.coerce.number().min(0).max(90),
  stock: z.coerce.number().int().min(0).max(100_000),
  sku: z.string().trim().max(60).optional().nullable(),
  thumbnail: imageUrl,
  images: z.array(imageUrl).max(8),
  categoryId: z.string().min(1).max(40),
  brand: z.string().trim().max(60).optional().nullable(),
  featured: z.boolean(),
  visible: z.boolean(),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]),
  specs: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) })).max(30),
  modelUrl: modelUrl.optional().nullable().or(z.literal("")),
  modelAuthentic: z.boolean().default(false),
});
export type ProductInputT = z.infer<typeof ProductInput>;

async function brandIdFor(name: string | null | undefined) {
  if (!name) return null;
  const slug = slugify(name);
  if (!slug) return null;
  return (await db.brand.upsert({ where: { slug }, create: { slug, name }, update: {} })).id;
}

async function uniqueSlug(base: string, excludeId?: string) {
  let slug = slugify(base) || "product";
  for (let i = 0; i < 20; i++) {
    const hit = await db.product.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${slugify(base)}-${Math.random().toString(36).slice(2, 6)}`;
  }
  throw new HttpError(500, "Could not allocate slug");
}

export async function createProduct(input: ProductInputT) {
  if (!(await db.category.findUnique({ where: { id: input.categoryId } }))) throw new HttpError(422, "Unknown category");
  return db.product.create({
    data: {
      slug: await uniqueSlug(input.title),
      title: input.title,
      description: input.description,
      price: input.price,
      discountPercent: input.discountPercent,
      stock: input.stock,
      sku: input.sku || null,
      thumbnail: input.thumbnail,
      categoryId: input.categoryId,
      brandId: await brandIdFor(input.brand),
      featured: input.featured,
      visible: input.visible,
      status: input.status,
      source: "MANUAL",
      images: { create: (input.images.length ? input.images : [input.thumbnail]).map((url, i) => ({ url, alt: input.title, sortOrder: i })) },
      specs: { create: input.specs.map((s, i) => ({ ...s, sortOrder: i })) },
      model3d: input.modelUrl ? { create: { url: input.modelUrl, authentic: input.modelAuthentic } } : undefined,
    },
  });
}

/** Updates a product; for imported products every changed syncable field becomes an override. */
export async function updateProduct(id: string, input: ProductInputT) {
  const current = await db.product.findUnique({ where: { id }, include: { images: true, specs: true, brand: true } });
  if (!current) throw new HttpError(404, "Product not found");
  const brandId = await brandIdFor(input.brand);
  const changed = new Set(current.overriddenFields);
  const mark = (f: string, differs: boolean) => differs && current.source !== "MANUAL" && changed.add(f);
  mark("title", current.title !== input.title);
  mark("description", current.description !== input.description);
  mark("price", !current.price.equals(new Prisma.Decimal(input.price)));
  mark("discountPercent", !current.discountPercent.equals(new Prisma.Decimal(input.discountPercent)));
  mark("stock", current.stock !== input.stock);
  mark("thumbnail", current.thumbnail !== input.thumbnail);
  mark("categoryId", current.categoryId !== input.categoryId);
  mark("brandId", current.brandId !== brandId);
  const imgs = input.images.length ? input.images : [input.thumbnail];
  const imagesChanged = JSON.stringify(current.images.sort((a, b) => a.sortOrder - b.sortOrder).map((i) => i.url)) !== JSON.stringify(imgs);
  mark("images", imagesChanged);
  const specsChanged = JSON.stringify(current.specs.sort((a, b) => a.sortOrder - b.sortOrder).map((s) => [s.label, s.value])) !== JSON.stringify(input.specs.map((s) => [s.label, s.value]));
  mark("specs", specsChanged);

  return db.$transaction(async (tx) => {
    const p = await tx.product.update({
      where: { id },
      data: {
        title: input.title,
        slug: current.title !== input.title && current.source === "MANUAL" ? await uniqueSlug(input.title, id) : undefined,
        description: input.description,
        price: input.price,
        discountPercent: input.discountPercent,
        stock: input.stock,
        sku: input.sku || null,
        thumbnail: input.thumbnail,
        categoryId: input.categoryId,
        brandId,
        featured: input.featured,
        visible: input.visible,
        status: input.status,
        overriddenFields: [...changed],
      },
    });
    if (imagesChanged) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({ data: imgs.map((url, i) => ({ productId: id, url, alt: input.title, sortOrder: i })) });
    }
    if (specsChanged) {
      await tx.productSpecification.deleteMany({ where: { productId: id } });
      await tx.productSpecification.createMany({ data: input.specs.map((s, i) => ({ productId: id, ...s, sortOrder: i })) });
    }
    if (input.modelUrl) await tx.productModel.upsert({ where: { productId: id }, create: { productId: id, url: input.modelUrl, authentic: input.modelAuthentic }, update: { url: input.modelUrl, authentic: input.modelAuthentic } });
    else await tx.productModel.deleteMany({ where: { productId: id } });
    return { product: p, overrides: [...changed] };
  });
}

export async function duplicateProduct(id: string) {
  const p = await db.product.findUnique({ where: { id }, include: { images: true, specs: true, model3d: true } });
  if (!p) throw new HttpError(404, "Product not found");
  return db.product.create({
    data: {
      slug: await uniqueSlug(`${p.title} copy`),
      title: `${p.title} (copy)`,
      description: p.description,
      price: p.price,
      discountPercent: p.discountPercent,
      stock: p.stock,
      sku: null,
      thumbnail: p.thumbnail,
      categoryId: p.categoryId,
      brandId: p.brandId,
      status: "DRAFT",
      visible: false,
      source: "MANUAL",
      images: { create: p.images.map((i) => ({ url: i.url, alt: i.alt, sortOrder: i.sortOrder })) },
      specs: { create: p.specs.map((s) => ({ label: s.label, value: s.value, sortOrder: s.sortOrder })) },
      model3d: p.model3d ? { create: { url: p.model3d.url, authentic: p.model3d.authentic } } : undefined,
    },
  });
}
