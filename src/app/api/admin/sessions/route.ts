import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "@/lib/auth/session";
import { sha256 } from "@/lib/auth/password";

/** Signs the current admin out of every other admin session. */
export const DELETE = adminRoute("analytics.view", async (_req, { admin, log }) => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value ?? "";
  const r = await db.session.deleteMany({ where: { userId: admin.id, scope: "admin", NOT: { tokenHash: sha256(token) } } });
  await log("auth.revoke_other_sessions", admin.email, { count: r.count });
  return { revoked: r.count };
});
