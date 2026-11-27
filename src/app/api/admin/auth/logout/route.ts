import { route } from "@/lib/api";
import { destroySession, getAdmin, clientIp } from "@/lib/auth/session";
import { audit } from "@/lib/security";

export const POST = route(async () => {
  const admin = await getAdmin();
  await destroySession("admin");
  if (admin) await audit(admin.id, "auth.admin_logout", admin.email, undefined, await clientIp());
  return { ok: true };
});
