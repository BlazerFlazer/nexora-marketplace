import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth/session";
import { STATUS_LABELS } from "@/server/orders-labels";
import { TgOrder } from "@/components/tg/order";

export const dynamic = "force-dynamic";

export default async function MiniAppOrder(props: PageProps<"/tg/orders/[id]">) {
  const { id } = await props.params;
  const placed = (await props.searchParams).placed === "1";
  const user = await getUser();
  if (!user) notFound();
  // Owner-scoped query (no IDOR).
  const o = await db.order.findFirst({ where: { id, userId: user.id }, include: { items: true, history: { orderBy: { createdAt: "asc" } } } });
  if (!o) notFound();
  return (
    <TgOrder
      placed={placed}
      order={{
        id: o.id,
        number: o.number,
        status: o.status,
        statusLabel: STATUS_LABELS[o.status],
        total: o.total.toFixed(2),
        eta: `${o.estimatedFrom.toDateString()} – ${o.estimatedTo.toDateString()}`,
        items: o.items.map((i) => ({ title: i.title, qty: i.quantity, lineTotal: i.lineTotal.toFixed(2), thumbnail: i.thumbnail })),
        history: o.history.map((h) => ({ status: STATUS_LABELS[h.status], note: h.note, at: h.createdAt.toISOString() })),
      }}
    />
  );
}
