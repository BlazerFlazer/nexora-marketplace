import "server-only";
import { db } from "./db";
import { HttpError } from "./api";

/**
 * Fixed-window rate limiter backed by PostgreSQL, so it works across serverless instances.
 * All time arithmetic happens in SQL against UTC, so the result doesn't depend on the
 * database session time zone or on JS Date parameter conversion.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<void> {
  const secs = Math.ceil(windowMs / 1000);
  const rows = await db.$queryRaw<{ count: number; retry: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, (now() AT TIME ZONE 'UTC') + make_interval(secs => ${secs}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < (now() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < (now() AT TIME ZONE 'UTC') THEN (now() AT TIME ZONE 'UTC') + make_interval(secs => ${secs}) ELSE "RateLimit"."resetAt" END
    RETURNING "count", CEIL(EXTRACT(EPOCH FROM ("resetAt" - (now() AT TIME ZONE 'UTC'))))::int AS retry`;
  const row = rows[0];
  if (row && row.count > limit) {
    throw new HttpError(429, `Too many attempts. Try again in ${Math.max(1, row.retry)}s.`, "RATE_LIMITED");
  }
}

export async function clearRateLimit(key: string) {
  await db.rateLimit.deleteMany({ where: { key } });
}

export async function audit(actorId: string | null, action: string, target?: string, meta?: object, ip?: string) {
  await db.adminAuditLog.create({ data: { actorId, action, target, meta: meta as never, ip } });
}
