import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { PROVIDER_IDS } from "@/lib/catalog/providers";

const Schema = z.object({
  enabled: z.boolean(),
  autoSync: z.boolean(),
  syncIntervalMin: z.number().int().min(15).max(10080),
});

/** Only flags and schedule are editable — the endpoint URL is fixed in code (SSRF guard). */
export const PATCH = adminRoute<RouteContext<"/api/admin/integrations/[id]">>("integrations.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  if (!(PROVIDER_IDS as string[]).includes(id)) throw new HttpError(404, "Unknown provider");
  const data = await body(req, Schema);
  await db.aPIProvider.update({ where: { id }, data });
  await log("integration.update", id, data);
  return { ok: true };
});
