import "server-only";
import type { NextRequest } from "next/server";
import { route } from "@/lib/api";
import { clientIp, requireAdmin, type SessionUser } from "@/lib/auth/session";
import type { Permission } from "@/lib/auth/permissions";
import { audit } from "@/lib/security";

export interface AdminCtx {
  admin: SessionUser;
  log: (action: string, target?: string, meta?: object) => Promise<void>;
}

/**
 * Every privileged endpoint goes through here: same-origin (CSRF) check via `route`,
 * server-side session + role permission check, and an audit logger bound to the actor.
 */
export function adminRoute<C = unknown>(permission: Permission, fn: (req: NextRequest, a: AdminCtx, ctx: C) => Promise<unknown>) {
  return route<C>(async (req, ctx) => {
    const admin = await requireAdmin(permission);
    const ip = await clientIp();
    return fn(req, { admin, log: (action, target, meta) => audit(admin.id, action, target, meta, ip) }, ctx);
  });
}
