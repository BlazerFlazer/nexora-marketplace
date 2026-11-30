import { body, HttpError, route } from "@/lib/api";
import { LoginSchema } from "@/lib/validation";
import { createSession, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { checkCredentials } from "@/server/auth";
import { isTelegramPlaceholder, mergeIntoWebAccount } from "@/server/telegram";

/**
 * Mini App → existing web account: the signed-in Telegram-only customer proves ownership of a web account
 * with its email + password (rate-limited). Both accounts are merged into the web account, which then
 * carries the Telegram identity. No duplicate account remains for that Telegram user.
 */
export const POST = route(async (req) => {
  const current = await requireUser();
  const me = await db.user.findUniqueOrThrow({ where: { id: current.id } });
  if (!me.telegramId || !isTelegramPlaceholder(me)) throw new HttpError(409, "This account is already a full web account");
  const { email, password } = await body(req, LoginSchema);
  const web = await checkCredentials(email, password, "customer");
  if (web.role.key !== "CUSTOMER") throw new HttpError(403, "Staff accounts can't be linked to a customer Telegram identity");
  if (web.telegramId) throw new HttpError(409, "That web account is already linked to a Telegram account");
  await mergeIntoWebAccount(me.id, web.id);
  await createSession(web.id, "customer", { crossSite: true });
  return { ok: true, name: web.name };
});
