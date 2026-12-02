import { HttpError, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { createLinkCode } from "@/server/telegram";

/** Web account → Telegram: returns a one-time t.me link; the bot links the verified sender to this account. */
export const POST = route(async () => {
  const user = await requireUser();
  await rateLimit(`tg-link:${user.id}`, 5, 10 * 60_000);
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { telegramId: true } });
  if (u.telegramId) throw new HttpError(409, "Telegram is already linked to this account");
  const bot = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (!bot) throw new HttpError(503, "Telegram bot is not configured yet", "TG_NOT_CONFIGURED");
  const code = await createLinkCode(user.id, "account");
  return { url: `https://t.me/${bot}?start=link_${code}`, expiresInMinutes: 15 };
});
