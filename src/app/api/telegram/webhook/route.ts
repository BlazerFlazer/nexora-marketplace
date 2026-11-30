import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { botConfigured } from "@/lib/telegram/bot-api";
import { processUpdate, UpdateSchema } from "@/server/telegram";
import { recordEvent } from "@/server/system";

export const dynamic = "force-dynamic";

function secretOk(req: NextRequest) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  return expected.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/**
 * Telegram Bot API webhook.
 * - authenticated with Telegram's `secret_token` header (secret stored only in Cloudflare secrets)
 * - structure validated with Zod
 * - idempotent: each update_id is recorded once, so Telegram retries never re-run commands
 * - 200 once accepted (even if the command itself failed — that's logged, not retried forever)
 */
export async function POST(req: NextRequest) {
  if (!botConfigured()) return NextResponse.json({ ok: false, error: "Bot not configured" }, { status: 503 });
  if (!secretOk(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > 1_000_000) return NextResponse.json({ ok: false }, { status: 413 });
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = UpdateSchema.safeParse(json);
  if (!parsed.success) {
    await recordEvent("warn", "telegram", "malformed update rejected");
    return NextResponse.json({ ok: false, error: "Malformed update" }, { status: 400 });
  }
  try {
    const status = await processUpdate(parsed.data);
    return NextResponse.json({ ok: true, status });
  } catch (e) {
    // Database unavailable etc.: let Telegram retry later (idempotency makes retries safe).
    await recordEvent("error", "telegram", "webhook failed", { error: e instanceof Error ? e.message.slice(0, 200) : "unknown" });
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

/** Liveness for monitoring — reveals nothing secret. */
export async function GET() {
  return NextResponse.json({ ok: true, configured: botConfigured(), secretConfigured: (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").length >= 16 });
}
