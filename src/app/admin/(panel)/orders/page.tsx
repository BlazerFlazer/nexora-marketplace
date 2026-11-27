import type { OrderStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { STATUS_LABELS } from "@/server/orders";
import { PageHead } from "@/components/admin/ui";
import { OrdersTable } from "@/components/admin/orders-table";

export const metadata = { title: "Orders" };

export default async function AdminOrders(props: PageProps<"/admin/orders">) {
  await pageAdmin("orders.view");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const status = typeof sp.status === "string" && sp.status in STATUS_LABELS ? (sp.status as OrderStatus) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const per = 30;
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { customerEmail: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * per, take: per, select: { id: true, number: true, createdAt: true, status: true, customerName: true, customerEmail: true, total: true, isSeeded: true, userId: true, _count: { select: { items: true } } } }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], _count: true }),
  ]);
  return (
    <div>
      <PageHead title="Demo orders" sub="Every simulated checkout appears here immediately. Status changes notify the customer's dashboard; no real refunds or shipments are possible." />
      <OrdersTable
        rows={rows.map((r) => ({ ...r, total: Number(r.total), createdAt: r.createdAt.toISOString(), items: r._count.items, statusLabel: STATUS_LABELS[r.status] }))}
        total={total}
        page={page}
        per={per}
        q={q}
        status={status ?? ""}
        counts={Object.fromEntries(counts.map((c) => [c.status, c._count]))}
        labels={STATUS_LABELS}
      />
    </div>
  );
}
