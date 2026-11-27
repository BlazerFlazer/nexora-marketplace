import { body, HttpError, route } from "@/lib/api";
import { LoginSchema } from "@/lib/validation";
import { clientIp, createSession } from "@/lib/auth/session";
import { checkCredentials } from "@/server/auth";
import { STAFF_ROLES } from "@/lib/auth/permissions";
import { audit } from "@/lib/security";

export const POST = route(async (req) => {
  const { email, password } = await body(req, LoginSchema);
  const ip = await clientIp();
  let user;
  try {
    user = await checkCredentials(email, password, "admin");
  } catch (e) {
    await audit(null, "auth.admin_login_failed", email, undefined, ip);
    throw e;
  }
  if (!STAFF_ROLES.includes(user.role.key)) {
    await audit(user.id, "auth.admin_login_denied", email, { role: user.role.key }, ip);
    throw new HttpError(403, "This account has no administration access");
  }
  await createSession(user.id, "admin");
  await audit(user.id, "auth.admin_login", email, undefined, ip);
  return { ok: true };
});
