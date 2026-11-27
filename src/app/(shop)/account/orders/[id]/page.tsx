import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/auth/session";
import { getI18n } from "@/lib/prefs.server";
import { STATUS_LABELS, STATUS_FLOW } from "@/server/orders";
import { StatusPill } from "@/components/account/status-pill";
import { DeliveryScene } from "@/stickmen/scenes";

export const dynamic = "force-dynamic";

const PATH = ["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED_SIMULATED", "DELIVERED_SIMULATED"] as const;

export default async function OrderDetail(props: PageProps<"/account/orders/[id]">) {
  const { id } = await props.params;
  const user = await pageUser(`/account/orders/${id}`);
  const { money } = await getI18n();
  // Scoped by userId so one customer can never open another's order (IDOR).
  const o = await db.order.findFirst({ where: { id, userId: user.id }, include: { items: true, history: { orderBy: { createdAt: "asc" } }, payment: true } });
  if (!o) notFound();
  const reached = new Set(o.history.map((h) => h.status));
  const terminal = o.status === "CANCELLED" || o.status === "REFUNDED_SIMULATED";
  void STATUS_FLOW;

  return (
    <div className="space-y-6">
      <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink"><ArrowLeft className="h-4 w-4" /> All orders</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker mb-2">DEMO / NOT A REAL TRANSACTION</p>
          <h1 className="font-mono text-3xl font-bold">{o.number}</h1>
          <p className="mt-1 text-[13px] text-ink-2">Placed {o.createdAt.toLocaleString()}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/receipt/${o.id}`} target="_blank" className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold hover:bg-surface"><FileText className="h-4 w-4" /> Receipt</a>
          <a href={`/api/receipt/${o.id}?download=1`} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-bg"><Download className="h-4 w-4" /> Download</a>
        </div>
      </div>

      <section className="rounded-[28px] border border-line p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Tracking (simulated)</h2>
          <StatusPill status={o.status} label={STATUS_LABELS[o.status]} />
        </div>
        {!terminal && <DeliveryScene className="my-3" />}
        <ol className="mt-4 grid gap-2 sm:grid-cols-5" aria-label="Progress">
          {PATH.map((s) => (
            <li key={s} className={`rounded-2xl border p-3 text-[12px] font-semibold ${reached.has(s) ? "border-mint/40 bg-mint/10 text-ink" : "border-line text-ink-2"}`}>{STATUS_LABELS[s]}</li>
          ))}
        </ol>
        <ol className="relative ml-2 mt-6 space-y-4 border-l border-line pl-6">
          {o.history.map((h) => (
            <li key={h.id}>
              <span className="absolute -left-[6px] mt-1.5 h-3 w-3 rounded-full bg-mint" />
              <p className="font-semibold">{STATUS_LABELS[h.status]}</p>
              <p className="text-[13px] text-ink-2">{h.note} · {h.createdAt.toLocaleString()}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[12px] text-ink-2">Estimated window {o.estimatedFrom.toDateString()} – {o.estimatedTo.toDateString()}. No courier is dispatched in demo mode.</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-[28px] border border-line p-6">
          <h2 className="mb-3 font-display text-xl font-semibold">Items</h2>
          <ul className="divide-y divide-line">
            {o.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.thumbnail} alt="" className="h-14 w-14 rounded-xl bg-surface-2 object-contain p-1" />
                <span className="min-w-0 flex-1 truncate font-semibold">{i.title}</span>
                <span className="text-[13px] text-ink-2">{money(i.unitPrice.toString())} × {i.quantity}</span>
                <span className="w-24 text-right font-semibold tabular-nums">{money(i.lineTotal.toString())}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-2 rounded-[28px] border border-line p-6 text-[14px]">
          <h2 className="mb-3 font-display text-xl font-semibold">Summary</h2>
          <Row l="Subtotal" v={money(o.subtotal.toString())} />
          <Row l={`Promo${o.promoCode ? ` (${o.promoCode})` : ""}`} v={`−${money(o.discountTotal.toString())}`} />
          <Row l="Demo shipping" v={money(o.shippingTotal.toString())} />
          <div className="flex justify-between border-t border-line pt-3 font-display text-xl font-semibold"><span>Total</span><span>{money(o.total.toString())}</span></div>
          <p className="pt-3 text-[12.5px] text-ink-2">{o.payment?.label} · {o.payment?.status.replace(/_/g, " ").toLowerCase()}</p>
          <p className="text-[12.5px] text-ink-2">Ship to (fictional): {o.customerName}, {o.addressLine}, {o.city}</p>
        </section>
      </div>
    </div>
  );
}

function Row({ l, v }: { l: string; v: string }) {
  return <div className="flex justify-between"><span className="text-ink-2">{l}</span><span className="font-semibold tabular-nums">{v}</span></div>;
}
