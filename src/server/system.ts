import "server-only";
import { db } from "@/lib/db";
import { log } from "./background";

/** Persists a system event for the health dashboard and mirrors it to structured logs. */
export async function recordEvent(level: "info" | "warn" | "error", source: string, message: string, meta?: Record<string, unknown>) {
  log(level, source, message, meta);
  try {
    await db.systemEvent.create({ data: { level, source, message: message.slice(0, 500), meta: meta as never } });
  } catch {
    /* the database may be the thing that is failing; the log line above still exists */
  }
}

/** Takes a short-lived named lock (uses the RateLimit table) so overlapping cron runs don't duplicate work. */
export async function tryLock(name: string, ttlSeconds: number): Promise<boolean> {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${`lock:${name}`}, 1, (now() AT TIME ZONE 'UTC') + make_interval(secs => ${ttlSeconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < (now() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < (now() AT TIME ZONE 'UTC') THEN (now() AT TIME ZONE 'UTC') + make_interval(secs => ${ttlSeconds}) ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return rows[0]?.count === 1;
}

export async function releaseLock(name: string) {
  await db.rateLimit.deleteMany({ where: { key: `lock:${name}` } });
}
