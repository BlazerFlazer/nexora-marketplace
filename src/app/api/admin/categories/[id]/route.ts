import { z } from "zod";
import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";

const Schema = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().max(200),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  featured: z.boolean(),
  sortOrder: z.number().int().min(0).max(100),
  image: z.string().url().startsWith("https://").max(500).nullable(),
});

export const PATCH = adminRoute<RouteContext<"/api/admin/categories/[id]">>("catalog.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const data = await body(req, Schema);
  await db.category.update({ where: { id }, data });
  await log("category.update", id, data);
  return { ok: true };
});
