import { NextResponse, type NextRequest } from "next/server";
import { loadOwnedOrder, receiptHtml } from "@/server/receipt";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/receipt/[id]">) {
  const { id } = await ctx.params;
  const order = await loadOwnedOrder(id);
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new NextResponse(receiptHtml(order), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
      ...(download ? { "content-disposition": `attachment; filename="nexora-DEMO-receipt-${order.number}.html"` } : {}),
    },
  });
}
