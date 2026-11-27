import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    const providers = await db.aPIProvider.findMany({ select: { id: true, status: true, lastSuccessAt: true } });
    return NextResponse.json({ ok: true, db: "up", demoMode: true, providers });
  } catch {
    return NextResponse.json({ ok: false, db: "down", demoMode: true }, { status: 503 });
  }
}
