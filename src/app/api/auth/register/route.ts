import { body, HttpError, route } from "@/lib/api";
import { RegisterSchema } from "@/lib/validation";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { clientIp, createSession } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security";
import { mergeGuestCart } from "@/server/cart";
import { track } from "@/server/analytics";
import { getPrefs } from "@/lib/prefs.server";
import { runInBackground } from "@/server/background";
import { notifyAdmins } from "@/server/telegram";
import { esc } from "@/lib/telegram/bot-api";

export const POST = route(async (req) => {
  await rateLimit(`register:${await clientIp()}`, 10, 60 * 60_000);
  const input = await body(req, RegisterSchema);
  if (input.email.endsWith("@seed.nexora.demo")) throw new HttpError(422, "That email domain is reserved");
  const exists = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new HttpError(409, "An account with this email already exists");
  const role = await db.role.findUniqueOrThrow({ where: { key: "CUSTOMER" } });
  const prefs = await getPrefs();
  const user = await db.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
      roleId: role.id,
      locale: prefs.locale,
      currency: prefs.currency,
      theme: prefs.theme,
      reducedMotion: prefs.motion === "reduced",
      stickmenOn: prefs.stickmen,
      wishlist: { create: {} },
      notifications: {
        create: { title: "Welcome to NEXORA", body: "Everything here is a demonstration — explore freely, nothing is charged.", href: "/marketplace" },
      },
    },
  });
  await createSession(user.id, "customer");
  await mergeGuestCart(user.id);
  await track({ type: "register", userId: user.id });
  runInBackground("telegram:new-user", () => notifyAdmins("newUser", `👤 New web customer: <b>${esc(user.name)}</b>`));
  return { ok: true, user: { id: user.id, name: user.name } };
});
