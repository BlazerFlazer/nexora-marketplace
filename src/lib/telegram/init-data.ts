import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Telegram Mini App initData verification — the official procedure
 * (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):
 *
 *   data_check_string = all received fields except `hash`, sorted by key, joined as "key=value" with "\n"
 *   secret_key        = HMAC_SHA256(key = "WebAppData", message = bot_token)
 *   valid  <=>  hex(HMAC_SHA256(key = secret_key, message = data_check_string)) === hash
 *
 * Plus freshness: `auth_date` must be within `maxAgeSeconds`. Only the result of this function may be
 * used for authentication — never initDataUnsafe or any user object sent separately by the client.
 */

export const TelegramUserSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().max(256).default(""),
  last_name: z.string().max(256).optional(),
  username: z.string().max(64).optional(),
  language_code: z.string().max(16).optional(),
  is_premium: z.boolean().optional(),
  photo_url: z.string().url().max(512).optional(),
  is_bot: z.boolean().optional(),
});
export type TelegramUser = z.infer<typeof TelegramUserSchema>;

export type InitDataResult =
  | { ok: true; user: TelegramUser; authDate: Date; startParam: string | null; queryId: string | null }
  | { ok: false; reason: "missing" | "malformed" | "bad_hash" | "expired" | "future" | "no_user" | "bot_user" };

export function validateInitData(raw: string, botToken: string, maxAgeSeconds = 3600, now = Date.now()): InitDataResult {
  if (!raw || raw.length > 8192 || !botToken) return { ok: false, reason: "missing" };
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return { ok: false, reason: "malformed" };

  const pairs: string[] = [];
  for (const [k, v] of params) if (k !== "hash") pairs.push(`${k}=${v}`);
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secretKey).update(dataCheckString).digest();
  const given = Buffer.from(hash, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "bad_hash" };

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: "malformed" };
  const ageSeconds = Math.floor(now / 1000) - authDate;
  if (ageSeconds > maxAgeSeconds) return { ok: false, reason: "expired" };
  if (ageSeconds < -60) return { ok: false, reason: "future" };

  const rawUser = params.get("user");
  if (!rawUser) return { ok: false, reason: "no_user" };
  let parsedUser: unknown;
  try {
    parsedUser = JSON.parse(rawUser);
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const user = TelegramUserSchema.safeParse(parsedUser);
  if (!user.success) return { ok: false, reason: "malformed" };
  if (user.data.is_bot) return { ok: false, reason: "bot_user" };

  return {
    ok: true,
    user: user.data,
    authDate: new Date(authDate * 1000),
    startParam: params.get("start_param"),
    queryId: params.get("query_id"),
  };
}

/** Test helper / documentation: builds a correctly signed initData string. */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const pairs = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort();
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(pairs.join("\n")).digest("hex");
  const p = new URLSearchParams(fields);
  p.set("hash", hash);
  return p.toString();
}
