import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";

type Ctx = RouteContext<"/api/admin/brands/[id]">;

export const PATCH = adminRoute<Ctx>("catalog.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const { name } = await body(req, z.object({ name: z.string().trim().min(1).max(60) }));
  await db.brand.update({ where: { id }, data: { name } });
  await log("brand.rename", id, { name });
  return { ok: true };
});

export const DELETE = adminRoute<Ctx>("catalog.manage", async (_req, { log }, ctx) => {
  const { id } = await ctx.params;
  const used = await db.product.count({ where: { brandId: id } });
  if (used > 0) throw new HttpError(409, `Brand is used by ${used} product(s). Reassign them first.`);
  await db.brand.delete({ where: { id } });
  await log("brand.delete", id);
  return { ok: true };
});
