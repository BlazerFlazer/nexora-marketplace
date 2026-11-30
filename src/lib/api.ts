import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AuthError } from "./auth/session";
import { runInBackground } from "@/server/background";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/**
 * CSRF defence for cookie-authenticated mutations: the Origin (or Referer) must match the Host.
 * Combined with SameSite=Lax cookies this blocks cross-site form/fetch submissions.
 */
export function assertSameOrigin(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const origin = req.headers.get("origin") ?? req.headers.get("referer");
  if (!origin || !host) throw new HttpError(403, "Missing origin");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Bad origin");
  }
  if (originHost !== host) throw new HttpError(403, "Cross-site request blocked");
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response | unknown>;

export function route<C = unknown>(fn: Handler<C>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      assertSameOrigin(req);
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
      if (e instanceof ZodError)
        return NextResponse.json(
          { error: "Validation failed", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
          { status: 422 },
        );
      const message = e instanceof Error ? e.message : String(e);
      const path = req.nextUrl.pathname;
            // waitUntil must be registered synchronously, before the response is returned.
      runInBackground("error-report", async () => {
        const [{ recordEvent }, { notifyAdmins }] = await Promise.all([import("@/server/system"), import("@/server/telegram")]);
        await recordEvent("error", "api", `${req.method} ${path} failed`, { error: message.slice(0, 300) });
        await notifyAdmins("errors", `⚠️ Server error on <code>${req.method} ${path}</code>`);
      });
      return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
    }
  };
}

export async function body<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  return schema.parse(json);
}
