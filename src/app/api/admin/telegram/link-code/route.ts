import { HttpError } from "@/lib/api";
import { adminRoute } from "@/server/admin";
import { createLinkCode } from "@/server/telegram";
import { rateLimit } from "@/lib/security";

/** Staff member links *their own* Telegram chat for admin alerts (they must press Start in the bot). */
export const POST = adminRoute("analytics.view", async (_req, { admin, log }) => {
  const bot = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (!bot) throw new HttpError(503, "TELEGRAM_BOT_USERNAME is not configured", "TG_NOT_CONFIGURED");
  await rateLimit(`tg-admin-link:${admin.id}`, 5, 10 * 60_000);
  const code = await createLinkCode(admin.id, "admin");
  await log("telegram.admin_link_code", admin.email);
  return { url: `https://t.me/${bot}?start=link_${code}`, expiresInMinutes: 15 };
});
