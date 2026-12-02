"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { useCart, useCartMutation } from "@/hooks/use-shop";
import { PromoBox, Totals } from "@/components/shop/cart-parts";
import { SafeImage } from "@/components/shop/safe-image";
import { EmptyBoxScene, StickLoader } from "@/stickmen/scenes";
import { useMainAction, useTg } from "@/components/tg/telegram-provider";

export default function MiniAppCart() {
  const { money } = useApp();
  const { haptic } = useTg();
  const router = useRouter();
  const cart = useCart();
  const m = useCartMutation();
  const data = cart.data;
  const has = !!data && data.items.length > 0;

  useMainAction(has ? { text: `Checkout · ${money(data!.quote.total)}`, onClick: () => { haptic("medium"); router.push("/tg/checkout"); } } : null, [has, data?.quote.total]);

  if (cart.isLoading) return <StickLoader className="py-24" label="Loading cart" />;
  if (!has)
    return (
      <div className="flex flex-col items-center py-14 text-center">
        <EmptyBoxScene />
        <p className="mt-2 font-display text-2xl font-semibold">Your cart is empty</p>
        <p className="mt-1 text-[13px] text-ink-2">The courier checked twice.</p>
        <Link href="/tg/catalog" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-ink px-6 font-bold text-bg">Browse catalog</Link>
      </div>
    );

  return (
    <div>
      <h1 className="px-1 font-display text-[26px] font-bold tracking-[-0.04em]">Cart</h1>
      <p className="px-1 text-[13px] text-ink-2">Same cart as your NEXORA web account.</p>
      <ul className="mt-4 space-y-2">
        {data!.items.map((i) => (
          <li key={i.id} className="flex gap-3 rounded-[22px] border border-line bg-surface p-2.5">
            <Link href={`/tg/product/${i.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
              <SafeImage src={i.thumbnail} alt={i.title} fill sizes="80px" className="object-contain p-1.5" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="line-clamp-2 text-[13.5px] font-semibold leading-tight">{i.title}</p>
              <p className="mt-0.5 font-display text-[15px] font-semibold tabular-nums">{money(i.lineTotal)}</p>
              <div className="mt-auto flex items-center justify-between">
                <div className="flex items-center rounded-full border border-line">
                  <button aria-label="Decrease" disabled={m.isPending} onClick={() => { haptic("select"); m.mutate({ productId: i.productId, quantity: i.quantity - 1, mode: "set" }); }} className="flex h-8 w-8 items-center justify-center"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="w-6 text-center text-[13px] font-bold tabular-nums">{i.quantity}</span>
                  <button aria-label="Increase" disabled={m.isPending || i.quantity >= Math.min(10, i.stock)} onClick={() => { haptic("select"); m.mutate({ productId: i.productId, quantity: i.quantity + 1, mode: "set" }); }} className="flex h-8 w-8 items-center justify-center disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
                </div>
                <button aria-label={`Remove ${i.title}`} onClick={() => { haptic("warning"); m.mutate({ productId: i.productId, quantity: 0, mode: "set" }); }} className="flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-4 rounded-[22px] border border-line bg-surface p-4">
        <PromoBox cart={data!} />
        <Totals cart={data!} />
      </div>
    </div>
  );
}
