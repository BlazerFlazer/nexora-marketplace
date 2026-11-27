import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { ProductInput, updateProduct } from "@/server/admin-products";

type Ctx = RouteContext<"/api/admin/products/[id]">;

export const PUT = adminRoute<Ctx>("catalog.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const input = await body(req, ProductInput);
  const r = await updateProduct(id, input);
  await log("product.update", id, { overrides: r.overrides });
  return { ok: true, overrides: r.overrides };
});

/** Small patches: reset sync overrides. */
export const PATCH = adminRoute<Ctx>("catalog.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const { resetOverrides } = await body(req, z.object({ resetOverrides: z.literal(true) }));
  if (resetOverrides) await db.product.update({ where: { id }, data: { overriddenFields: [] } });
  await log("product.reset_overrides", id);
  return { ok: true };
});

export const DELETE = adminRoute<Ctx>("catalog.manage", async (_req, { log }, ctx) => {
  const { id } = await ctx.params;
  const p = await db.product.findUnique({ where: { id }, select: { title: true, source: true } });
  if (!p) throw new HttpError(404, "Product not found");
  // Order items keep their title/price snapshot (productId becomes null) so demo orders stay intact.
  await db.product.delete({ where: { id } });
  await log("product.delete", id, { title: p.title, source: p.source });
  return { ok: true };
});
