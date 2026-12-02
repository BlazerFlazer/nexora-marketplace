import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public liveness/readiness probe. Reveals status only — no hosts, credentials or internals. */
export async function GET() {
  const runtime = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers" ? "workers" : "node";
  try {
    const t0 = Date.now();
    await db.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - t0;
    const providers = await db.aPIProvider.findMany({ select: { id: true, status: true, lastSuccessAt: true } });
    return NextResponse.json({ ok: true, runtime, db: "up", dbLatencyMs, demoMode: true, providers }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, runtime, db: "down", demoMode: true }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
