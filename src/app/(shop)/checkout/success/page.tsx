import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadOwnedOrder } from "@/server/receipt";
import { getI18n } from "@/lib/prefs.server";
import { getUser } from "@/lib/auth/session";
import { SuccessView } from "@/components/checkout/success-view";
import { STATUS_LABELS } from "@/server/orders";

export const metadata: Metadata = { title: "Demo order confirmed", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SuccessPage(props: PageProps<"/checkout/success">) {
  const id = (await props.searchParams).order;
  if (typeof id !== "string") notFound();
  const order = await loadOwnedOrder(id);
  if (!order) notFound();
  const { money } = await getI18n();
  const user = await getUser();
  return (
    <SuccessView
      order={{
        id: order.id,
        number: order.number,
        total: money(order.total.toString()),
        items: order.items.map((i) => ({ title: i.title, qty: i.quantity, thumbnail: i.thumbnail })),
        eta: `${order.estimatedFrom.toDateString()} – ${order.estimatedTo.toDateString()}`,
        history: order.history.map((h) => ({ status: STATUS_LABELS[h.status], note: h.note, at: h.createdAt.toISOString() })),
      }}
      isMember={!!user}
    />
  );
}
