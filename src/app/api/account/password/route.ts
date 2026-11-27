import { z } from "zod";
import { cookies } from "next/headers";
import { body, HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { getAdmin, getUser, clientIp, ADMIN_COOKIE, CUSTOMER_COOKIE } from "@/lib/auth/session";
import { hashPassword, sha256, verifyPassword } from "@/lib/auth/password";
import { passwordSchema } from "@/lib/validation";
import { audit, rateLimit } from "@/lib/security";

/** Password change for customers and staff. Every other session of the account is revoked. */
export const POST = route(async (req) => {
  const scope = req.nextUrl.searchParams.get("scope") === "admin" ? "admin" : "customer";
  const actor = scope === "admin" ? await getAdmin() : await getUser();
  if (!actor) throw new HttpError(401, "Sign in required");
  await rateLimit(`pwchange:${actor.id}`, 5, 15 * 60_000);
  const { current, next } = await body(req, z.object({ current: z.string().min(1).max(128), next: passwordSchema }));
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (!(await verifyPassword(current, user.passwordHash))) throw new HttpError(422, "Current password is incorrect");
  if (current === next) throw new HttpError(422, "Choose a different password");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  const token = (await cookies()).get(scope === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE)?.value ?? "";
  await db.session.deleteMany({ where: { userId: user.id, NOT: { tokenHash: sha256(token) } } });
  if (scope === "admin") await audit(user.id, "auth.password_change", user.email, undefined, await clientIp());
  return { ok: true };
});
