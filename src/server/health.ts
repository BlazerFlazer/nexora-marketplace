import "server-only";
import { db } from "@/lib/db";
import { botStatus } from "./telegram";

/** Collects system health without exposing credentials or connection strings. */
export async function collectHealth() {
  const runtime = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers" ? "cloudflare-workers" : `node ${typeof process !== "undefined" ? process.version : ""}`;
  let dbOk = false;
  let dbMs: number | null = null;
  let queryMs: number | null = null;
  try {
    const t0 = Date.now();
    await db.$queryRaw`SELECT 1`;
    dbMs = Date.now() - t0;
    const t1 = Date.now();
    await db.product.findMany({ where: { status: "ACTIVE", visible: true }, orderBy: { rating: "desc" }, take: 12, select: { id: true } });
    queryMs = Date.now() - t1;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  if (!dbOk) return { runtime, db: { ok: false, latencyMs: null, catalogQueryMs: null }, providers: [], lastCron: null, errors: [], errorCount24h: 0, bot: { configured: false as const } };

  const day = new Date(Date.now() - 86_400_000);
  const [providers, lastSync, lastCron, errors, errorCount24h, bot] = await Promise.all([
    db.aPIProvider.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true, enabled: true, status: true, lastSuccessAt: true, lastAttemptAt: true, importedCount: true, failedRequests: true, lastLatencyMs: true } }),
    db.synchronizationLog.findFirst({ where: { status: { in: ["success", "partial"] } }, orderBy: { createdAt: "desc" }, select: { providerId: true, createdAt: true, status: true } }),
    db.systemEvent.findFirst({ where: { source: "cron" }, orderBy: { createdAt: "desc" }, select: { createdAt: true, level: true, message: true } }),
    db.systemEvent.findMany({ where: { level: { in: ["error", "warn"] } }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, level: true, source: true, message: true, createdAt: true } }),
    db.systemEvent.count({ where: { level: "error", createdAt: { gte: day } } }),
    botStatus(),
  ]);
  return {
    runtime,
    db: { ok: true, latencyMs: dbMs, catalogQueryMs: queryMs },
    providers,
    lastSync,
    lastCron,
    errors,
    errorCount24h,
    bot:
      bot.configured && bot.ok
        ? { configured: true as const, ok: true as const, username: bot.me.username, webhookUrl: bot.webhook.url, pending: bot.webhook.pending_update_count, lastError: bot.webhook.last_error_message ?? null, lastErrorAt: bot.webhook.last_error_date ? new Date(bot.webhook.last_error_date * 1000).toISOString() : null }
        : bot,
  };
}
export type Health = Awaited<ReturnType<typeof collectHealth>>;
