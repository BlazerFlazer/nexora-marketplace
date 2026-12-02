import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "../db";
import { randomToken, sha256 } from "./password";
import { can, STAFF_ROLES, type Permission, type RoleKey } from "./permissions";

export const CUSTOMER_COOKIE = "nx_session";
export const ADMIN_COOKIE = "nx_admin";
export const GUEST_COOKIE = "nx_guest";
const CUSTOMER_TTL_MS = 30 * 86_400_000;
const ADMIN_TTL_MS = 8 * 3_600_000;

export type Scope = "customer" | "admin";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: RoleKey;
  xp: number;
  locale: string;
  currency: string;
  theme: string;
  stickmenOn: boolean;
  reducedMotion: boolean;
}

const secure = () => process.env.NODE_ENV === "production";

/**
 * @param opts.crossSite Telegram Mini App sessions: Telegram Web/Desktop embed the app in a third-party
 *   iframe, so the cookie must be SameSite=None; Secure; Partitioned (CHIPS). CSRF protection for these
 *   sessions comes from the mandatory same-origin check on every mutation (see lib/api.ts).
 */
export async function createSession(userId: string, scope: Scope, opts: { crossSite?: boolean } = {}): Promise<void> {
  const token = randomToken();
  const ttl = scope === "admin" ? ADMIN_TTL_MS : CUSTOMER_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await db.session.create({ data: { tokenHash: sha256(token), userId, scope, expiresAt, userAgent: ua } });
  (await cookies()).set(scope === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE, token, {
    httpOnly: true,
    sameSite: opts.crossSite ? "none" : "lax",
    secure: opts.crossSite ? true : secure(),
    partitioned: opts.crossSite ? true : undefined,
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(scope: Scope): Promise<void> {
  const jar = await cookies();
  const name = scope === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE;
  const token = jar.get(name)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(name);
}

async function loadSession(scope: Scope): Promise<SessionUser | null> {
  const token = (await cookies()).get(scope === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { include: { role: true } } },
  });
  if (!session || session.scope !== scope) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  const u = session.user;
  if (u.status !== "ACTIVE") return null;
  if (scope === "admin" && !STAFF_ROLES.includes(u.role.key)) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role.key,
    xp: u.xp,
    locale: u.locale,
    currency: u.currency,
    theme: u.theme,
    stickmenOn: u.stickmenOn,
    reducedMotion: u.reducedMotion,
  };
}

/** Current storefront user (cached per request). */
export const getUser = cache(() => loadSession("customer"));
/** Current staff member (cached per request). Requires a separate admin session cookie. */
export const getAdmin = cache(() => loadSession("admin"));

export class AuthError extends Error {
  constructor(
    public status: 401 | 403,
    message: string,
  ) {
    super(message);
  }
}

/** Server-side guard for every privileged handler and admin page. */
export async function requireAdmin(permission?: Permission): Promise<SessionUser> {
  const admin = await getAdmin();
  if (!admin) throw new AuthError(401, "Admin session required");
  if (permission && !can(admin.role, permission)) throw new AuthError(403, `Missing permission: ${permission}`);
  return admin;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw new AuthError(401, "Sign in required");
  return user;
}

/** For server pages: the signed-in customer, or a redirect to sign-in (pages render in parallel with layouts). */
export async function pageUser(next: string): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** For admin pages: the staff member with the permission, or a redirect / forbidden screen. */
export async function pageAdmin(permission?: Permission): Promise<SessionUser> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (permission && !can(admin.role, permission)) redirect("/admin?denied=" + encodeURIComponent(permission));
  return admin;
}

/** Guest identity for carts/orders placed without an account. */
export async function getGuestToken(create = false): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(GUEST_COOKIE)?.value;
  if (existing && /^[A-Za-z0-9_-]{20,64}$/.test(existing)) return existing;
  if (!create) return null;
  const token = randomToken(24);
  jar.set(GUEST_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secure(), path: "/", maxAge: 60 * 86_400 });
  return token;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Cloudflare sets cf-connecting-ip (not client-controllable behind Cloudflare); x-forwarded-for elsewhere.
  return h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}
