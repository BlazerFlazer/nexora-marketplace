"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { FileText } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { SafeImage } from "@/components/shop/safe-image";
import { DeliveryScene } from "@/stickmen/scenes";
import { Dialog } from "@/components/ui/dialog";
import { bus } from "@/store/bus";
import { useMainAction, useTg } from "./telegram-provider";

interface O {
  id: string; number: string; status: string; statusLabel: string; total: string; eta: string;
  items: { title: string; qty: number; lineTotal: string; thumbnail: string }[];
  history: { status: string; note: string; at: string }[];
}

const PATH = ["Confirmed", "Processing", "Packed", "Shipped — Simulated", "Delivered — Simulated"];

export function TgOrder({ order, placed }: { order: O; placed: boolean }) {
  const { money } = useApp();
  const { haptic } = useTg();
  const [showReceipt, setShowReceipt] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (!placed) return;
    haptic("success");
    const t = setTimeout(() => bus.emit("checkout:success", { orderNumber: order.number }), 400);
    return () => clearTimeout(t);
  }, [placed, order.number, haptic]);
  useMainAction(placed ? { text: "Continue shopping", onClick: () => router.push("/tg"), tone: "ink" } : null, [placed]);

  const reached = new Set(order.history.map((h) => h.status));
  const receipt = `/api/receipt/${order.id}`;

  return (
    <div className="space-y-4" data-stickman-stage>
      {placed && (
        <div className="pt-4 text-center">
          <svg viewBox="0 0 100 100" className="mx-auto h-20 w-20" aria-hidden>
            <motion.circle cx="50" cy="50" r="44" fill="none" stroke="var(--mint)" strokeWidth="6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8 }} />
            <motion.path d="M30 52 L45 66 L71 38" fill="none" stroke="var(--mint)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.4 }} />
          </svg>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-2">DEMO / NOT A REAL TRANSACTION</p>
          <h1 className="mt-1 font-display text-[26px] font-bold tracking-[-0.04em]">Demo order confirmed</h1>
        </div>
      )}
      <section className="rounded-[22px] border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[18px] font-bold">{order.number}</p>
            <p className="text-[12px] text-ink-2">{money(order.total)} · not charged</p>
          </div>
          <span className="rounded-full bg-blue/15 px-2.5 py-1 text-[11px] font-bold text-blue">{order.statusLabel}</span>
        </div>
        <DeliveryScene className="my-3" />
        <ol className="grid grid-cols-5 gap-1" aria-label="Progress">
          {PATH.map((s) => <li key={s} className={`h-1.5 rounded-full ${reached.has(s) ? "bg-mint" : "bg-surface-2"}`} title={s} />)}
        </ol>
        <p className="mt-2 text-[11.5px] text-ink-2">Estimated {order.eta} — simulated, nothing ships.</p>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-4">
        <h2 className="mb-2 font-display text-[16px] font-semibold">Timeline</h2>
        <ol className="relative ml-2 space-y-3 border-l border-line pl-4">
          {order.history.map((h, i) => (
            <li key={i}>
              <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-mint" />
              <p className="text-[13.5px] font-semibold">{h.status}</p>
              <p className="text-[12px] text-ink-2">{h.note} · {new Date(h.at).toLocaleString()}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-3">
        <ul className="space-y-2">
          {order.items.map((i) => (
            <li key={i.title} className="flex items-center gap-3">
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-surface-2"><SafeImage src={i.thumbnail} alt="" fill sizes="48px" className="object-contain p-1" /></span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{i.title} × {i.qty}</span>
              <span className="text-[13px] tabular-nums">{money(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
      </section>

      <button onClick={() => setShowReceipt(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line font-semibold">
        <FileText className="h-4 w-4" /> View demo receipt
      </button>
      {/* In-app sheet: the receipt needs this session's cookie, which an external browser wouldn't have. */}
      <Dialog open={showReceipt} onClose={() => setShowReceipt(false)} title={`Demo receipt ${order.number}`} variant="sheet">
        <iframe src={receipt} title="Demo receipt" className="h-[70dvh] w-full border-0 bg-white" />
      </Dialog>
    </div>
  );
}
