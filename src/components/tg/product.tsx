"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Minus, Plus, Share2, Star, Truck, ChevronDown, Zap } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { useAddToCart, useWishlist } from "@/hooks/use-shop";
import { useRecent } from "@/store/local";
import { SafeImage } from "@/components/shop/safe-image";
import { ProductTile, TgSection } from "./product-tile";
import { useMainAction, useTg } from "./telegram-provider";
import { cn } from "@/lib/utils";

interface P {
  id: string; slug: string; title: string; description: string; brand: string | null; category: string; thumbnail: string; images: string[];
  price: string; finalPrice: string; discountPercent: number; rating: number; reviewCount: number; stock: number; specs: { label: string; value: string }[];
}

export function TgProduct({ p, related, eta }: { p: P; related: ProductCardData[]; eta: string }) {
  const { money } = useApp();
  const { haptic, share } = useTg();
  const router = useRouter();
  const add = useAddToCart();
  const wl = useWishlist();
  const pushRecent = useRecent((s) => s.push);
  const [qty, setQty] = useState(1);
  const [idx, setIdx] = useState(0);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const out = p.stock <= 0;
  const max = Math.min(10, p.stock);

  useEffect(() => pushRecent(p.id), [p.id, pushRecent]);

  const addToCart = async (then?: () => void) => {
    setBusy(true);
    haptic("medium");
    try {
      await add.add(p, qty, strip.current);
      haptic("success");
      then?.();
    } catch {
      haptic("error");
    } finally {
      setBusy(false);
    }
  };

  // Native Telegram MainButton (floating CTA in browsers).
  useMainAction(out ? { text: "Out of stock", onClick: () => {}, disabled: true } : { text: `Add to cart · ${money(Number(p.finalPrice) * qty)}`, onClick: () => void addToCart(), loading: busy }, [qty, busy, out, p.finalPrice]);

  return (
    <div>
      <div ref={strip} className="no-scrollbar -mx-3 flex snap-x snap-mandatory overflow-x-auto" onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {p.images.map((src, i) => (
          <div key={src + i} className="relative aspect-square w-full shrink-0 snap-center bg-surface">
            <SafeImage src={src} alt={`${p.title} — image ${i + 1}`} fill sizes="100vw" priority={i === 0} className="object-contain p-8" />
          </div>
        ))}
      </div>
      {p.images.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5" aria-hidden>
          {p.images.map((_, i) => <span key={i} className={cn("h-1.5 rounded-full transition-all", i === idx ? "w-5 bg-ink" : "w-1.5 bg-line-strong")} />)}
        </div>
      )}

      <div className="mt-4 px-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-2">{p.brand ?? p.category}</p>
          <div className="flex gap-1.5">
            <button onClick={(e) => { haptic("light"); wl.toggle.mutate({ productId: p.id, el: e.currentTarget }); }} aria-label="Save to wishlist" aria-pressed={wl.has(p.id)} data-stickman="wishlist" className={cn("flex h-10 w-10 items-center justify-center rounded-full border", wl.has(p.id) ? "border-violet bg-violet text-white" : "border-line")}>
              <Heart className={cn("h-4 w-4", wl.has(p.id) && "fill-current")} />
            </button>
            <button onClick={() => share({ startParam: `p_${p.slug}`, text: `${p.title} on NEXORA (demo store)`, webPath: `/tg/product/${p.slug}` })} aria-label="Share" className="flex h-10 w-10 items-center justify-center rounded-full border border-line">
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <h1 className="mt-1 font-display text-[24px] font-semibold leading-tight tracking-[-0.03em]">{p.title}</h1>
        <p className="mt-1.5 flex items-center gap-1 text-[12.5px] text-ink-2">
          <Star className="h-3.5 w-3.5 fill-mint text-mint" /> {p.rating.toFixed(1)} · {p.reviewCount} reviews
        </p>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-display text-[30px] font-semibold tabular-nums">{money(p.finalPrice)}</span>
          {p.discountPercent >= 1 && (
            <>
              <s className="text-[13px] text-ink-2">{money(p.price)}</s>
              <span className="rounded-full bg-mint px-2 py-0.5 text-[11px] font-extrabold text-on-accent" data-stickman="discount">−{Math.round(p.discountPercent)}%</span>
            </>
          )}
        </div>
        <p className={cn("mt-1 text-[12.5px] font-semibold", out ? "text-danger" : p.stock <= 5 ? "text-warn" : "text-mint")}>{out ? "Out of stock" : p.stock <= 5 ? `Only ${p.stock} left` : "In stock"} · demo inventory</p>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-12 items-center rounded-2xl border border-line" role="group" aria-label="Quantity">
            <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => { haptic("select"); setQty((q) => q - 1); }} className="flex h-12 w-11 items-center justify-center disabled:opacity-30"><Minus className="h-4 w-4" /></button>
            <output className="w-8 text-center font-bold tabular-nums">{qty}</output>
            <button aria-label="Increase quantity" disabled={qty >= max} onClick={() => { haptic("select"); setQty((q) => q + 1); }} className="flex h-12 w-11 items-center justify-center disabled:opacity-30"><Plus className="h-4 w-4" /></button>
          </div>
          <button
            disabled={out || busy}
            data-stickman="checkout"
            onClick={() => addToCart(() => router.push("/tg/checkout"))}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line-strong font-bold disabled:opacity-40"
          >
            <Zap className="h-4 w-4 text-mint" /> Buy now — Demo
          </button>
        </div>

        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-surface p-3 text-[12.5px]">
          <Truck className="h-4 w-4 shrink-0 text-mint" /> Simulated standard delivery {eta}. No real shipment.
        </p>

        <p className="mt-5 text-[14.5px] leading-relaxed text-ink-2">{p.description}</p>

        {p.specs.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-2xl border border-line">
            <button onClick={() => setSpecsOpen((o) => !o)} aria-expanded={specsOpen} className="flex w-full items-center justify-between px-4 py-3 text-[14px] font-semibold">
              Specifications <ChevronDown className={cn("h-4 w-4 transition-transform", specsOpen && "rotate-180")} />
            </button>
            {specsOpen && (
              <dl className="divide-y divide-line border-t border-line text-[13px]">
                {p.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[110px_1fr] gap-3 px-4 py-2.5">
                    <dt className="text-ink-2">{s.label}</dt>
                    <dd className="font-semibold">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
      </div>

      {related.length > 0 && (
        <TgSection title="Related">
          <div className="no-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3">
            {related.map((r) => <ProductTile key={r.id} p={r} rail />)}
          </div>
        </TgSection>
      )}
    </div>
  );
}
