import { z } from "zod";
import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";

/** Toggles admin alerts for the requesting staff member, or unlinks their chat. */
export const PATCH = adminRoute("analytics.view", async (req, { admin, log }) => {
  const input = await body(req, z.object({ adminNotify: z.boolean().optional(), unlink: z.literal(true).optional() }));
  if (input.unlink) await db.user.update({ where: { id: admin.id }, data: { adminNotify: false, telegramChatId: null, telegramStartedAt: null } });
  else if (input.adminNotify !== undefined) await db.user.update({ where: { id: admin.id }, data: { adminNotify: input.adminNotify } });
  await log("telegram.admin_prefs", admin.email, input);
  return { ok: true };
});
