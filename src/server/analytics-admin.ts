import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type RangeKey = "today" | "7d" | "30d" | "90d" | "custom";

export function resolveRange(range: RangeKey, from?: string | null, to?: string | null) {
  const end = new Date();
  const start = new Date();
  if (range === "today") start.setHours(0, 0, 0, 0);
  else if (range === "custom" && from) {
    const f = new Date(from);
    const t = to ? new Date(to) : end;
    if (!isNaN(f.getTime()) && !isNaN(t.getTime()) && f <= t) {
      t.setHours(23, 59, 59, 999);
      return { start: f, end: t };
    }
    start.setDate(start.getDate() - 30);
  } else start.setDate(start.getDate() - (range === "7d" ? 7 : range === "90d" ? 90 : 30));
  return { start, end };
}

/**
 * Dashboard metrics computed from stored demonstration events and orders.
 * `includeSeeded` toggles the clearly-flagged example data created by the seed script.
 */
export async function dashboardMetrics(start: Date, end: Date, includeSeeded: boolean) {
  const seededFilter = includeSeeded ? {} : { isSeeded: false };
  const orderWhere: Prisma.OrderWhereInput = { createdAt: { gte: start, lte: end }, ...seededFilter };
  const evWhere = (type: string): Prisma.AnalyticsEventWhereInput => ({ type, createdAt: { gte: start, lte: end }, ...seededFilter });

  const [users, newUsers, products, orders, revenueAgg, statusGroups, addToCart, checkoutStart, placed, topViewed, topSold, catSales, recentOrders, recentAudit, providers, seededOrders, seededInRange] = await Promise.all([
    db.user.count({ where: includeSeeded ? {} : { isSeeded: false } }),
    db.user.count({ where: { createdAt: { gte: start, lte: end }, ...(includeSeeded ? {} : { isSeeded: false }) } }),
    db.product.count({ where: { status: { not: "ARCHIVED" } } }),
    db.order.count({ where: orderWhere }),
    db.order.aggregate({ where: { ...orderWhere, status: { notIn: ["CANCELLED", "REFUNDED_SIMULATED"] } }, _sum: { total: true }, _avg: { total: true } }),
    db.order.groupBy({ by: ["status"], where: orderWhere, _count: true }),
    db.analyticsEvent.count({ where: evWhere("add_to_cart") }),
    db.analyticsEvent.count({ where: evWhere("checkout_start") }),
    db.analyticsEvent.count({ where: evWhere("order_placed") }),
    db.analyticsEvent.groupBy({ by: ["productId"], where: { ...evWhere("product_view"), productId: { not: null } }, _count: { productId: true }, orderBy: { _count: { productId: "desc" } }, take: 6 }),
    db.orderItem.groupBy({ by: ["productId", "title"], where: { order: orderWhere, productId: { not: null } }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 6 }),
    db.orderItem.groupBy({ by: ["category"], where: { order: { ...orderWhere, status: { notIn: ["CANCELLED", "REFUNDED_SIMULATED"] } } }, _sum: { lineTotal: true }, _count: true, orderBy: { _sum: { lineTotal: "desc" } } }),
    db.order.findMany({ where: orderWhere, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, number: true, total: true, status: true, customerName: true, createdAt: true, isSeeded: true } }),
    db.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { actor: { select: { name: true } } } }),
    db.aPIProvider.findMany({ orderBy: { id: "asc" } }),
    db.order.count({ where: { isSeeded: true } }),
    db.order.count({ where: { isSeeded: true, createdAt: { gte: start, lte: end } } }),
  ]);

  const viewedProducts = await db.product.findMany({ where: { id: { in: topViewed.map((v) => v.productId!) } }, select: { id: true, title: true, thumbnail: true } });

  // Daily series (orders + revenue) for the selected window.
  const daily = await db.$queryRaw<{ day: Date; orders: bigint; revenue: Prisma.Decimal | null }[]>`
    SELECT date_trunc('day', "createdAt") AS day, COUNT(*) AS orders,
           SUM(CASE WHEN status NOT IN ('CANCELLED','REFUNDED_SIMULATED') THEN total ELSE 0 END) AS revenue
    FROM "Order"
    WHERE "createdAt" BETWEEN ${start} AND ${end} ${includeSeeded ? Prisma.empty : Prisma.sql`AND "isSeeded" = false`}
    GROUP BY 1 ORDER BY 1`;
  const series: { day: string; orders: number; revenue: number }[] = [];
  const map = new Map(daily.map((d) => [new Date(d.day).toISOString().slice(0, 10), d]));
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    const row = map.get(k);
    series.push({ day: k.slice(5), orders: row ? Number(row.orders) : 0, revenue: row ? Number(row.revenue ?? 0) : 0 });
    if (series.length > 120) break;
  }

  const abandonment = addToCart > 0 ? Math.max(0, Math.round((1 - placed / Math.max(addToCart, 1)) * 100)) : 0;

  return {
    totals: {
      users,
      newUsers,
      products,
      orders,
      revenue: Number(revenueAgg._sum.total ?? 0),
      aov: Number(revenueAgg._avg.total ?? 0),
      addToCart,
      checkoutStart,
      placed,
      abandonment,
    },
    series,
    statuses: statusGroups.map((s) => ({ status: s.status, count: s._count })),
    topViewed: topViewed.map((v) => ({ ...viewedProducts.find((p) => p.id === v.productId), views: v._count.productId })),
    topSold: topSold.map((s) => ({ title: s.title, qty: s._sum.quantity ?? 0, revenue: Number(s._sum.lineTotal ?? 0) })),
    categories: catSales.map((c) => ({ category: c.category, revenue: Number(c._sum.lineTotal ?? 0), items: c._count })),
    recentOrders: recentOrders.map((o) => ({ ...o, total: Number(o.total) })),
    recentAudit,
    providers,
    seeded: { total: seededOrders, inRange: seededInRange, included: includeSeeded },
  };
}
export type Metrics = Awaited<ReturnType<typeof dashboardMetrics>>;
