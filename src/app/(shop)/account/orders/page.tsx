import Link from "next/link";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/auth/session";
import { getI18n } from "@/lib/prefs.server";
import { STATUS_LABELS } from "@/server/orders";
import { StatusPill } from "@/components/account/status-pill";
import { DeliveryScene } from "@/stickmen/scenes";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await pageUser("/account/orders");
  const { t, money } = await getI18n();
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { items: true } }, items: { take: 4, select: { thumbnail: true } } } });
  return (
    <div>
      <h1 className="font-display text-4xl font-bold tracking-[-0.04em]">{t("account.orders")}</h1>
      <DeliveryScene className="my-6 max-w-lg" />
      {orders.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line-strong p-10 text-center text-ink-2">
          Your courier is waiting for a first parcel. <Link href="/marketplace" className="font-semibold text-ink underline underline-offset-4">Browse the marketplace</Link>.
        </p>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center gap-4 rounded-3xl border border-line p-4 transition hover:border-line-strong hover:bg-surface">
                <div className="flex -space-x-3">
                  {o.items.map((i, k) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={k} src={i.thumbnail} alt="" className="h-12 w-12 rounded-full border-2 border-bg bg-surface-2 object-contain" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono font-semibold">{o.number}</p>
                  <p className="text-[12.5px] text-ink-2">{o.createdAt.toLocaleString()} · {o._count.items} items · {o.deliveryMethod.toLowerCase()}</p>
                </div>
                <StatusPill status={o.status} label={STATUS_LABELS[o.status]} />
                <span className="w-28 text-right font-display text-lg font-semibold tabular-nums">{money(o.total.toString())}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
