"use client";
import { useEffect } from "react";
import { motion } from "motion/react";
import { Download, Package, ArrowRight, FileText } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/shop/safe-image";
import { bus } from "@/store/bus";
import { DeliveryScene } from "@/stickmen/scenes";

interface Props {
  order: { id: string; number: string; total: string; items: { title: string; qty: number; thumbnail: string }[]; eta: string; history: { status: string; note: string; at: string }[] };
  isMember: boolean;
}

const FUTURE = ["Processing", "Packed", "Shipped — Simulated", "Delivered — Simulated"];

export function SuccessView({ order, isMember }: Props) {
  const { t } = useApp();
  useEffect(() => {
    const id = setTimeout(() => bus.emit("checkout:success", { orderNumber: order.number }), 400);
    return () => clearTimeout(id);
  }, [order.number]);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 text-center sm:px-6">
      <div className="relative mx-auto h-28 w-28" data-stickman-stage>
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
          <motion.circle cx="50" cy="50" r="44" fill="none" stroke="var(--mint)" strokeWidth="6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
          <motion.path d="M30 52 L45 66 L71 38" fill="none" stroke="var(--mint)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.6, duration: 0.5 }} />
        </svg>
      </div>
      <p className="kicker mt-8">DEMO / NOT A REAL TRANSACTION</p>
      <h1 className="mt-3 font-display text-[clamp(2.4rem,6vw,4.4rem)] font-bold leading-none tracking-[-0.045em]">{t("success.title")}</h1>
      <p className="mt-4 text-ink-2">
        Order <strong className="font-mono text-ink" data-testid="order-number">{order.number}</strong> · {order.total} (not charged)
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button href={isMember ? `/account/orders/${order.id}` : `/api/receipt/${order.id}`} size="lg" icon={<ArrowRight className="h-4 w-4" />}>
          {isMember ? t("success.viewOrder") : "View receipt"}
        </Button>
        <a
          href={`/api/receipt/${order.id}?download=1`}
          className="inline-flex h-14 items-center gap-2 rounded-full border border-line px-7 text-[15px] font-semibold transition hover:border-line-strong hover:bg-surface"
        >
          <Download className="h-4 w-4" /> {t("success.receipt")}
        </a>
      </div>

      <div className="mt-14 rounded-[32px] border border-line bg-surface p-6 text-left">
        <div className="flex items-center justify-between gap-4">
          <p className="kicker">Simulated timeline</p>
          <p className="text-[12px] text-ink-2">ETA {order.eta}</p>
        </div>
        <DeliveryScene className="my-4" />
        <ol className="relative ml-3 space-y-5 border-l border-line pl-6">
          {order.history.map((h, i) => (
            <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 + i * 0.15 }}>
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-mint" />
              <p className="font-semibold">{h.status}</p>
              <p className="text-[13px] text-ink-2">{h.note} · {new Date(h.at).toLocaleTimeString()}</p>
            </motion.li>
          ))}
          {FUTURE.map((s) => (
            <li key={s} className="opacity-45">
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-line-strong bg-bg" />
              <p className="font-semibold">{s}</p>
              <p className="text-[13px] text-ink-2">Advanced by an administrator in the demo control panel</p>
            </li>
          ))}
        </ol>
      </div>

      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {order.items.map((i) => (
          <li key={i.title} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-[12.5px]">
            <span className="relative h-8 w-8 overflow-hidden rounded-full bg-surface-2"><SafeImage src={i.thumbnail} alt="" fill sizes="32px" className="object-contain" /></span>
            {i.title} × {i.qty}
          </li>
        ))}
      </ul>
      <p className="mt-10 flex items-center justify-center gap-2 text-[12px] text-ink-2">
        <Package className="h-3.5 w-3.5" /> No payment was taken and nothing will ship. <FileText className="h-3.5 w-3.5" /> Receipts carry a DEMO watermark.
      </p>
    </div>
  );
}
