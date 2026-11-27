import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { syncProvider } from "@/lib/catalog/sync";
import type { ProviderId } from "@/lib/catalog/providers";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Vercel Cron entry point: syncs providers whose auto-sync interval has elapsed. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const due = await db.aPIProvider.findMany({ where: { enabled: true, autoSync: true } });
  const results = [];
  for (const p of due) {
    const last = p.lastAttemptAt?.getTime() ?? 0;
    if (Date.now() - last < p.syncIntervalMin * 60_000) continue;
    results.push(await syncProvider(db, p.id as ProviderId, "auto"));
  }
  return NextResponse.json({ ran: results.length, results });
}
