import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { syncProvider } from "@/lib/catalog/sync";
import type { ProviderId } from "@/lib/catalog/providers";
import { recordEvent, releaseLock, tryLock } from "@/server/system";
import { notifyAdmins } from "@/server/telegram";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/**
 * Scheduled job (Cloudflare Cron Trigger → cloudflare/worker.ts → here; Vercel Cron also works).
 * - syncs providers whose auto-sync interval has elapsed
 * - housekeeping: expired sessions/locks/rate-limit rows, old webhook update ids and system events
 * A database lock prevents overlapping runs from duplicating work.
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await tryLock("cron", 15 * 60))) return NextResponse.json({ skipped: "another run holds the lock" });
  const started = Date.now();
  try {
    const due = await db.aPIProvider.findMany({ where: { enabled: true, autoSync: true } });
    const results = [];
    for (const p of due) {
      if (Date.now() - (p.lastAttemptAt?.getTime() ?? 0) < p.syncIntervalMin * 60_000) continue;
      const r = await syncProvider(db, p.id as ProviderId, "auto");
      results.push(r);
      if (r.status === "failed") {
        await recordEvent("error", "sync", `${p.id} sync failed`, { message: r.message });
        await notifyAdmins("syncFailures", `🔌 Catalog sync failed for <b>${p.name}</b>. Cached products remain available.`);
      }
    }
    const now = new Date();
    const housekeeping = await Promise.all([
      db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
      db.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }),
      db.telegramUpdate.deleteMany({ where: { receivedAt: { lt: new Date(Date.now() - 14 * 86_400_000) } } }),
      db.systemEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) } } }),
      db.telegramLinkCode.deleteMany({ where: { expiresAt: { lt: now } } }),
    ]);
    await recordEvent("info", "cron", "scheduled run complete", { synced: results.length, ms: Date.now() - started, cron: req.nextUrl.searchParams.get("cron") });
    return NextResponse.json({ ran: results.length, results, cleaned: housekeeping.map((h) => h.count) });
  } catch (e) {
    await recordEvent("error", "cron", "scheduled run failed", { error: e instanceof Error ? e.message.slice(0, 300) : String(e) });
    return NextResponse.json({ error: "Cron run failed" }, { status: 500 });
  } finally {
    await releaseLock("cron").catch(() => {});
  }
}
