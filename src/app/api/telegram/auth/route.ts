import { z } from "zod";
import { body, HttpError, route } from "@/lib/api";
import { botToken } from "@/lib/telegram/bot-api";
import { validateInitData } from "@/lib/telegram/init-data";
import { clientIp, createSession, getUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security";
import { findOrCreateTelegramUser, isTelegramPlaceholder } from "@/server/telegram";
import { mergeGuestCart } from "@/server/cart";
import { track } from "@/server/analytics";
import { levelFor } from "@/lib/xp";
import { db } from "@/lib/db";

/** initData is accepted for sign-in for up to 24 h after Telegram issued it. */
const MAX_AGE_SECONDS = 24 * 3600;

/**
 * Mini App sign-in. The ONLY input is the raw initData string; the user identity comes exclusively
 * from its verified, signed payload. initDataUnsafe or client-sent user fields are never consulted.
 */
export const POST = route(async (req) => {
  await rateLimit(`tg-auth:${await clientIp()}`, 30, 10 * 60_000);
  const token = botToken();
  if (!token) throw new HttpError(503, "Telegram sign-in is not configured on this deployment", "TG_NOT_CONFIGURED");
  const { initData } = await body(req, z.object({ initData: z.string().min(10).max(8192) }));
  const v = validateInitData(initData, token, MAX_AGE_SECONDS);
  if (!v.ok) throw new HttpError(401, `Telegram data rejected (${v.reason})`, "TG_INVALID");

  // A web customer already signed in on this device (without a Telegram identity) gets it linked.
  const current = await getUser();
  let linkToUserId: string | null = null;
  if (current) {
    const u = await db.user.findUnique({ where: { id: current.id }, select: { telegramId: true } });
    if (!u?.telegramId) linkToUserId = current.id;
  }
  const { user, created, linked } = await findOrCreateTelegramUser(v.user, { linkToUserId });

  await createSession(user.id, "customer", { crossSite: true });
  await mergeGuestCart(user.id);
  await track({ type: "tg_launch", userId: user.id, meta: { created, linked, startParam: v.startParam?.slice(0, 64) ?? null } });
  return {
    ok: true,
    created,
    linked,
    user: { id: user.id, name: user.name, xp: user.xp, level: levelFor(user.xp), telegramOnly: isTelegramPlaceholder(user), photoUrl: user.telegramPhotoUrl },
  };
});
