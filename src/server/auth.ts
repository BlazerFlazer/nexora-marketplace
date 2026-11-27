import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { hashPassword, randomToken, verifyPassword } from "@/lib/auth/password";
import { HttpError } from "@/lib/api";
import { clearRateLimit, rateLimit } from "@/lib/security";
import { clientIp } from "@/lib/auth/session";
import { PREFS_COOKIE, serializePrefs, PrefsSchema } from "@/lib/prefs";

// A real scrypt record for a random password: verifying against it keeps timing uniform for unknown emails.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword(randomToken()));

export async function checkCredentials(email: string, password: string, scope: "customer" | "admin") {
  const ip = await clientIp();
  const ipKey = `login:${scope}:ip:${ip}`;
  const emailKey = `login:${scope}:email:${email}`;
  await rateLimit(ipKey, scope === "admin" ? 10 : 25, 15 * 60_000);
  await rateLimit(emailKey, scope === "admin" ? 5 : 8, 15 * 60_000);

  const user = await db.user.findUnique({ where: { email }, include: { role: true } });
  const stored = user && user.passwordHash.startsWith("scrypt$") ? user.passwordHash : await getDummyHash();
  const ok = (await verifyPassword(password, stored).catch(() => false)) && !!user && user.passwordHash === stored;
  if (!user || !ok) throw new HttpError(401, "Email or password is incorrect");
  if (user.status !== "ACTIVE") throw new HttpError(403, "This account is suspended");
  await clearRateLimit(emailKey);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return user;
}

/** Applies the account's stored preferences to the prefs cookie after sign-in. */
export async function applyUserPrefs(u: { locale: string; currency: string; theme: string; reducedMotion: boolean; stickmenOn: boolean }) {
  const prefs = PrefsSchema.parse({ locale: u.locale, currency: u.currency, theme: u.theme, motion: u.reducedMotion ? "reduced" : "full", stickmen: u.stickmenOn });
  (await cookies()).set(PREFS_COOKIE, serializePrefs(prefs), { path: "/", maxAge: 31536000, sameSite: "lax" });
}
