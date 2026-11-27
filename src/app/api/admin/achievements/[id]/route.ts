import { z } from "zod";
import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";

const Schema = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().min(2).max(160),
  xp: z.number().int().min(0).max(1000),
  hidden: z.boolean(),
});

/** Achievement copy and XP are editable; unlock rules live in code (src/lib/xp.ts). */
export const PATCH = adminRoute<RouteContext<"/api/admin/achievements/[id]">>("users.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const data = await body(req, Schema);
  await db.achievement.update({ where: { id }, data });
  await log("achievement.update", id, data);
  return { ok: true };
});
