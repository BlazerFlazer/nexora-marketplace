"use client";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, Trash2, Heart, Tag, X, Truck } from "lucide-react";
import { toast } from "sonner";
import type { CartView } from "@/server/cart";
import { useApp } from "@/components/providers/app-context";
import { useCartMutation, usePromo, useWishlist } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";
import { SafeImage } from "./safe-image";
import { cn } from "@/lib/utils";

export function CartLines({ cart, compact }: { cart: CartView; compact?: boolean }) {
  const { t, money } = useApp();
  const m = useCartMutation();
  const wl = useWishlist();
  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {cart.items.map((i) => (
          <motion.li
            key={i.id}
            layout
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40, height: 0, paddingTop: 0, paddingBottom: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="flex gap-3.5 py-4"
          >
            <Link href={`/product/${i.slug}`} className={cn("relative shrink-0 overflow-hidden rounded-2xl bg-surface-2", compact ? "h-20 w-20" : "h-24 w-24 sm:h-28 sm:w-28")}>
              <SafeImage src={i.thumbnail} alt={i.title} fill sizes="112px" className="object-contain p-2" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-2">{i.brand ?? i.category}</p>
                  <Link href={`/product/${i.slug}`} className="line-clamp-2 text-[14px] font-semibold leading-snug hover:text-mint">
                    {i.title}
                  </Link>
                </div>
                <p className="shrink-0 text-right font-display text-[15px] font-semibold tabular-nums">
                  {money(i.lineTotal)}
                  {i.originalLineTotal !== i.lineTotal && <s className="block text-[11px] font-normal text-ink-2">{money(i.originalLineTotal)}</s>}
                </p>
              </div>
              <div className="mt-auto flex items-center justify-between pt-2">
                <div className="flex items-center rounded-full border border-line" role="group" aria-label={t("product.quantity")}>
                  <button aria-label="Decrease" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-40" disabled={m.isPending} onClick={() => m.mutate({ productId: i.productId, quantity: i.quantity - 1, mode: "set" })}>
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center text-[13px] font-bold tabular-nums" aria-live="polite">{i.quantity}</span>
                  <button aria-label="Increase" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-40" disabled={m.isPending || i.quantity >= Math.min(10, i.stock)} onClick={() => m.mutate({ productId: i.productId, quantity: i.quantity + 1, mode: "set" })}>
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    className="flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink"
                    onClick={async (e) => {
                      if (!wl.has(i.productId)) await wl.toggle.mutateAsync({ productId: i.productId, el: e.currentTarget });
                      m.mutate({ productId: i.productId, quantity: 0, mode: "set" });
                    }}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t("cart.moveToWishlist")}</span>
                  </button>
                  <button aria-label={t("cart.remove")} className="flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:bg-danger/10 hover:text-danger" onClick={() => m.mutate({ productId: i.productId, quantity: 0, mode: "set" })}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
      {cart.unavailable.length > 0 && (
        <li className="py-3 text-[12px] text-warn">
          {cart.unavailable.length} item(s) are no longer available and were excluded: {cart.unavailable.map((u) => u.title).join(", ")}
        </li>
      )}
    </ul>
  );
}

export function PromoBox({ cart }: { cart: CartView }) {
  const { t } = useApp();
  const { apply, remove } = usePromo();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (cart.promoCode) {
    const applied = cart.quote.promo?.applied;
    return (
      <div className={cn("flex items-center justify-between rounded-2xl border px-3 py-2.5 text-[13px]", applied ? "border-mint/40 bg-mint/10" : "border-warn/40 bg-warn/10")}>
        <span className="flex items-center gap-2 font-bold">
          <Tag className="h-4 w-4" /> {cart.promoCode}
          {!applied && <span className="font-normal text-warn">— not applicable right now</span>}
        </span>
        <button onClick={() => remove.mutate()} aria-label="Remove promo code" className="rounded-full p-1 hover:bg-surface-2">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setErr(null);
        apply.mutate(code, {
          onSuccess: () => {
            toast.success(`Code ${code.toUpperCase()} applied`);
            setCode("");
          },
          onError: (e) => setErr(e.message),
        });
      }}
    >
      <label htmlFor="promo" className="sr-only">
        {t("cart.promo")}
      </label>
      <div className="flex gap-2">
        <input
          id="promo"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={`${t("cart.promo")} — try NEXORA10`}
          aria-invalid={!!err}
          aria-describedby={err ? "promo-err" : undefined}
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 font-mono text-[13px] uppercase outline-none focus:border-violet aria-[invalid=true]:border-danger"
        />
        <Button type="submit" size="md" variant="quiet" state={apply.isPending ? "loading" : "idle"} disabled={code.length < 2} magnetic={false}>
          {t("cart.apply")}
        </Button>
      </div>
      {err && (
        <p id="promo-err" role="alert" className="mt-1.5 px-2 text-[12px] text-danger">
          {err}
        </p>
      )}
    </form>
  );
}

export function Totals({ cart, showShippingHint = true }: { cart: CartView; showShippingHint?: boolean }) {
  const { t, money } = useApp();
  const q = cart.quote;
  const remaining = Number(q.freeShippingRemaining);
  const pct = Math.min(100, (Number(q.subtotal) / 100) * 100);
  return (
    <div className="space-y-2.5 text-[14px]">
      {showShippingHint && cart.items.length > 0 && (
        <div className="mb-4 rounded-2xl bg-surface p-3">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold">
            <Truck className="h-4 w-4 text-mint" />
            {remaining > 0 ? t("cart.freeShipping", { amount: money(remaining) }) : t("cart.freeShippingDone")}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <motion.div className="h-full rounded-full bg-mint" initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", damping: 24 }} />
          </div>
        </div>
      )}
      <Row label={t("cart.subtotal")} value={money(q.subtotal)} />
      {Number(q.productSavings) > 0 && <Row label={t("cart.savings")} value={`−${money(q.productSavings)}`} tone="mint" />}
      {Number(q.promoDiscount) > 0 && <Row label={`${t("cart.promo")} (${q.promo?.code})`} value={`−${money(q.promoDiscount)}`} tone="mint" />}
      <Row label={t("cart.shipping")} value={Number(q.shipping) === 0 ? "Free" : money(q.shipping)} />
      <div className="flex items-baseline justify-between border-t border-line pt-3">
        <span className="font-semibold">{t("cart.total")}</span>
        <span className="font-display text-2xl font-semibold tabular-nums" data-testid="cart-total">{money(q.total)}</span>
      </div>
      <p className="text-[11.5px] text-ink-2">Totals are calculated on the server. Demo only — nothing is charged.</p>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "mint" }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-ink-2">{label}</span>
      <span className={cn("font-semibold tabular-nums", tone === "mint" && "text-mint")}>{value}</span>
    </div>
  );
}
