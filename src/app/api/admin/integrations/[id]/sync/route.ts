import { HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { syncProvider } from "@/lib/catalog/sync";
import { PROVIDER_IDS, type ProviderId } from "@/lib/catalog/providers";
import { rateLimit } from "@/lib/security";
import { recordEvent } from "@/server/system";
import { notifyAdmins } from "@/server/telegram";

export const maxDuration = 60;

export const POST = adminRoute<RouteContext<"/api/admin/integrations/[id]/sync">>("integrations.manage", async (_req, { admin, log }, ctx) => {
  const { id } = await ctx.params;
  if (!(PROVIDER_IDS as string[]).includes(id)) throw new HttpError(404, "Unknown provider");
  await rateLimit(`sync:${admin.id}`, 6, 60_000);
  const result = await syncProvider(db, id as ProviderId, "manual");
  await log("integration.sync", id, result);
  if (result.status === "failed") {
    await recordEvent("error", "sync", `${id} manual sync failed`, { message: result.message });
    await notifyAdmins("syncFailures", `🔌 Manual catalog sync failed for <b>${id}</b>. Cached products remain available.`);
  }
  return result;
});
