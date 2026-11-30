"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Heart, Plus, Check, Star } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { useAddToCart, useWishlist } from "@/hooks/use-shop";
import { SafeImage } from "@/components/shop/safe-image";
import { useTg } from "./telegram-provider";
import { cn } from "@/lib/utils";

/** Compact, thumb-friendly product tile for the Mini App (2-column grid or rail). */
export function ProductTile({ p, rail }: { p: ProductCardData; rail?: boolean }) {
  const { money } = useApp();
  const { haptic } = useTg();
  const add = useAddToCart();
  const wl = useWishlist();
  const btn = useRef<HTMLButtonElement>(null);
  const [added, setAdded] = useState(false);
  const saved = wl.has(p.id);
  return (
    <article className={cn("relative flex flex-col rounded-[22px] border border-line bg-surface p-2", rail && "w-[44vw] max-w-[200px] shrink-0 snap-start")}>
      <Link href={`/tg/product/${p.slug}`} className="relative aspect-square overflow-hidden rounded-[16px] bg-surface-2">
        <SafeImage src={p.thumbnail} alt={p.title} fill sizes="45vw" className="object-contain p-3" />
        {p.discountPercent >= 1 && <span className="absolute left-2 top-2 rounded-full bg-mint px-1.5 py-0.5 text-[10px] font-extrabold text-on-accent">−{Math.round(p.discountPercent)}%</span>}
      </Link>
      <button
        onClick={(e) => {
          haptic("light");
          wl.toggle.mutate({ productId: p.id, el: e.currentTarget });
        }}
        aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        aria-pressed={saved}
        data-stickman="wishlist"
        className={cn("absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur", saved ? "bg-violet text-white" : "bg-bg/70 text-ink")}
      >
        <Heart className={cn("h-4 w-4", saved && "fill-current")} />
      </button>
      <Link href={`/tg/product/${p.slug}`} className="mt-2 line-clamp-2 min-h-[2.4em] px-0.5 text-[13px] font-semibold leading-tight">
        {p.title}
      </Link>
      <div className="mt-1 flex items-center gap-1 px-0.5 text-[11px] text-ink-2">
        <Star className="h-3 w-3 fill-mint text-mint" /> {p.rating.toFixed(1)}
      </div>
      <div className="mt-1.5 flex items-end justify-between gap-1 px-0.5">
        <div className="min-w-0">
          <p className="truncate font-display text-[15px] font-semibold tabular-nums">{money(p.finalPrice)}</p>
          {p.discountPercent >= 1 && <s className="block text-[10.5px] text-ink-2">{money(p.price)}</s>}
        </div>
        <button
          ref={btn}
          disabled={p.stock <= 0 || add.isPending}
          data-stickman="cart"
          aria-label={`Add ${p.title} to cart`}
          onClick={async () => {
            haptic("medium");
            try {
              await add.add(p, 1, btn.current);
              haptic("success");
              setAdded(true);
              setTimeout(() => setAdded(false), 1200);
            } catch {
              haptic("error");
            }
          }}
          className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-40", added ? "bg-mint text-on-accent" : "bg-ink text-bg")}
        >
          {added ? <Check className="h-4 w-4" strokeWidth={3} /> : <Plus className="h-4 w-4" strokeWidth={2.6} />}
        </button>
      </div>
    </article>
  );
}

export function TileSkeleton() {
  return (
    <div className="rounded-[22px] border border-line p-2">
      <div className="skeleton aspect-square rounded-[16px]" />
      <div className="skeleton mt-2 h-3 w-4/5 rounded" />
      <div className="skeleton mt-2 h-8 w-full rounded-full" />
    </div>
  );
}

export function TgSection({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2.5 flex items-end justify-between px-1">
        <h2 className="font-display text-[19px] font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
