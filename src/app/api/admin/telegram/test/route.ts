import { HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { notifyUser } from "@/server/telegram";
import { rateLimit } from "@/lib/security";

/**
 * Sends a test notification to the requesting admin's OWN linked chat only.
 * There is intentionally no endpoint for messaging other users or bulk sends.
 */
export const POST = adminRoute("analytics.view", async (_req, { admin, log }) => {
  await rateLimit(`tg-test:${admin.id}`, 5, 10 * 60_000);
  const me = await db.user.findUniqueOrThrow({ where: { id: admin.id }, select: { id: true, telegramChatId: true, telegramStartedAt: true, telegramNotify: true } });
  if (!me.telegramChatId || !me.telegramStartedAt) throw new HttpError(409, "Link your Telegram chat first (Connect my Telegram)");
  const status = await notifyUser({ ...me, telegramNotify: true }, "test", "🔔 <b>NEXORA Control</b>\nTest notification — your admin alerts are working.");
  await log("telegram.test_notification", admin.email, { status });
  if (status !== "sent") throw new HttpError(502, `Delivery ${status}. Check the bot token and that you have not blocked the bot.`);
  return { status };
});
