import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { StickmanSchema } from "@/lib/config/schema";

export const PUT = adminRoute("content.manage", async (req, { log }) => {
  const s = await body(req, StickmanSchema);
  await db.stickmanConfiguration.upsert({ where: { id: "default" }, create: { id: "default", ...s }, update: s });
  await log("stickmen.update", "default", s);
  return { ok: true };
});
