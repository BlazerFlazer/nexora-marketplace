import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { BannerInput } from "@/server/admin-banners";

type Ctx = RouteContext<"/api/admin/banners/[id]">;

export const PUT = adminRoute<Ctx>("content.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const input = await body(req, BannerInput);
  await db.banner.update({ where: { id }, data: input });
  await log("banner.update", id);
  return { ok: true };
});

export const DELETE = adminRoute<Ctx>("content.manage", async (_req, { log }, ctx) => {
  const { id } = await ctx.params;
  await db.banner.delete({ where: { id } });
  await log("banner.delete", id);
  return { ok: true };
});
