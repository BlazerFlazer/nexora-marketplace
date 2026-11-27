import { NextResponse, type NextRequest } from "next/server";

/**
 * Network-boundary concerns only:
 * - marks CMS draft-preview requests (`?preview=draft`) with a header; the server still verifies
 *   an admin session with content.manage before showing any draft.
 * - adds a strict-ish CSP-adjacent hardening header set for admin routes.
 * Authorization itself always happens in server code, never here.
 */
export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.delete("x-nx-preview");
  if (req.nextUrl.searchParams.get("preview") === "draft") headers.set("x-nx-preview", "1");
  const res = NextResponse.next({ request: { headers } });
  if (req.nextUrl.pathname.startsWith("/admin")) {
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|avif|ico)$).*)"],
};
