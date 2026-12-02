import { HttpError } from "@/lib/api";
import { getConfig } from "@/lib/config/site";
import { botConfigured } from "@/lib/telegram/bot-api";
import { adminRoute } from "@/server/admin";
import { applyBotSetup } from "@/server/telegram";
import { rateLimit } from "@/lib/security";

/** Registers the webhook (with secret_token), commands, menu button and descriptions with Telegram. */
export const POST = adminRoute("settings.manage", async (_req, { admin, log }) => {
  if (!botConfigured()) throw new HttpError(503, "TELEGRAM_BOT_TOKEN is not configured", "TG_NOT_CONFIGURED");
  await rateLimit(`tg-setup:${admin.id}`, 5, 10 * 60_000);
  const results = await applyBotSetup(await getConfig("telegram"));
  await log("telegram.apply_setup", undefined, results);
  return { results };
});
