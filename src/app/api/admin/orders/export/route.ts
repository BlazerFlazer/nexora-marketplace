import { NextResponse } from "next/server";
import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { STATUS_LABELS } from "@/server/orders";

const csv = (v: unknown) => {
  const s = String(v ?? "");
  // Neutralise spreadsheet formula injection, then quote.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const GET = adminRoute("orders.view", async (req, { log }) => {
  const status = req.nextUrl.searchParams.get("status");
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const orders = await db.order.findMany({
    where: {
      ...(status && status in STATUS_LABELS ? { status: status as OrderStatus } : {}),
      ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { customerEmail: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
    include: { _count: { select: { items: true } } },
  });
  const header = ["number", "created_at", "status", "customer", "email", "items", "subtotal", "discount", "shipping", "total", "promo", "delivery", "seeded_example"];
  const rows = orders.map((o) =>
    [o.number, o.createdAt.toISOString(), STATUS_LABELS[o.status], o.customerName, o.customerEmail, o._count.items, o.subtotal, o.discountTotal, o.shippingTotal, o.total, o.promoCode ?? "", o.deliveryMethod, o.isSeeded ? "yes" : "no"].map(csv).join(","),
  );
  await log("order.export_csv", undefined, { count: orders.length });
  return new NextResponse(["# NEXORA demo orders - NOT REAL TRANSACTIONS", header.join(","), ...rows].join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="nexora-demo-orders-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
});
