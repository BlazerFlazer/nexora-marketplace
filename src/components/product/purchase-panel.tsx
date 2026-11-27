"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Minus, Plus, Scale, Share2, ShoppingBag, Truck, Zap, ShieldCheck, Check } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-context";
import { useAddToCart, useWishlist } from "@/hooks/use-shop";
import { useCompare, useRecent } from "@/store/local";
import { Button, type ButtonState } from "@/components/ui/button";
import { Badge, Price, Rating } from "@/components/ui/bits";
import { cn } from "@/lib/utils";

export interface PanelProduct {
  id: string;
  slug: string;
  title: string;
  brand: string | null;
  category: string;
  categorySlug: string;
  thumbnail: string;
  price: string;
  finalPrice: string;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  stock: number;
  source: string;
}

export function PurchasePanel({ p, delivery }: { p: PanelProduct; delivery: { standard: string; express: string } }) {
  const { t } = useApp();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [addState, setAddState] = useState<ButtonState>("idle");
  const [buyState, setBuyState] = useState<ButtonState>("idle");
  const addBtn = useRef<HTMLButtonElement>(null);
  const add = useAddToCart();
  const wl = useWishlist();
  const compare = useCompare();
  const pushRecent = useRecent((s) => s.push);
  const max = Math.min(10, p.stock);
  const out = p.stock <= 0;

  useEffect(() => pushRecent(p.id), [p.id, pushRecent]);

  const doAdd = async (state: (s: ButtonState) => void) => {
    state("loading");
    try {
      await add.add(p, qty, addBtn.current);
      state("success");
      setTimeout(() => state("idle"), 1400);
      return true;
    } catch {
      state("error");
      setTimeout(() => state("idle"), 1400);
      return false;
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: p.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {}
  };

  const stockLabel = out ? t("product.outOfStock") : p.stock <= 5 ? t("product.lowStock", { n: p.stock }) : t("product.inStock");

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{p.category}</Badge>
        {p.discountPercent >= 1 && <Badge tone="mint">{t("product.off", { n: Math.round(p.discountPercent) })}</Badge>}
        <Badge tone="blue">Source: {p.source === "DUMMYJSON" ? "DummyJSON" : p.source === "FAKESTORE" ? "Fake Store API" : p.source === "MANUAL" ? "NEXORA editorial" : "Local"}</Badge>
      </div>
      {p.brand && <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.16em] text-ink-2">{p.brand}</p>}
      <h1 className="mt-1 font-display text-[clamp(2rem,3.6vw,3.2rem)] font-semibold leading-[1] tracking-[-0.035em]">{p.title}</h1>
      <div className="mt-3 flex items-center gap-3">
        <Rating value={p.rating} size={15} />
        <a href="#reviews" className="text-[13px] text-ink-2 underline-offset-4 hover:underline">{t("product.reviews", { n: p.reviewCount })}</a>
      </div>

      <div className="mt-6">
        <Price final={p.finalPrice} original={p.price} discount={p.discountPercent} size="lg" />
      </div>
      <p className={cn("mt-2 flex items-center gap-1.5 text-[13px] font-semibold", out ? "text-danger" : p.stock <= 5 ? "text-warn" : "text-mint")}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" /> {stockLabel} <span className="font-normal text-ink-2">· demo inventory</span>
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <div className="flex h-14 items-center rounded-full border border-line" role="group" aria-label={t("product.quantity")}>
          <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} className="flex h-14 w-12 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-30">
            <Minus className="h-4 w-4" />
          </button>
          <output className="w-8 text-center font-bold tabular-nums" aria-live="polite">{qty}</output>
          <button aria-label="Increase quantity" disabled={qty >= max} onClick={() => setQty((q) => q + 1)} className="flex h-14 w-12 items-center justify-center rounded-full hover:bg-surface-2 disabled:opacity-30">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <Button ref={addBtn} size="lg" stickman="cart" state={addState} disabled={out} onClick={() => doAdd(setAddState)} icon={<ShoppingBag className="h-4 w-4" />} className="flex-1 sm:flex-none">
          {t("product.addToCart")}
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="mint"
          size="lg"
          stickman="checkout"
          state={buyState}
          disabled={out}
          icon={<Zap className="h-4 w-4" />}
          onClick={async () => {
            if (await doAdd(setBuyState)) router.push("/checkout");
          }}
        >
          {t("product.buyNow")}
        </Button>
        <IconToggle on={wl.has(p.id)} label={t("product.wishlist")} onClick={(e) => wl.toggle.mutate({ productId: p.id, el: e.currentTarget })}>
          <Heart className={cn("h-5 w-5", wl.has(p.id) && "fill-current")} />
        </IconToggle>
        <IconToggle
          on={compare.ids.includes(p.id)}
          label={t("product.compare")}
          onClick={() => {
            const r = compare.toggle(p.id);
            if (r === "full") toast.error("You can compare up to 4 products");
            else toast(r === "added" ? "Added to compare" : "Removed from compare", { action: { label: t("nav.compare"), onClick: () => router.push("/compare") } });
          }}
        >
          <Scale className="h-5 w-5" />
        </IconToggle>
        <IconToggle on={false} label={t("product.share")} onClick={share}>
          <Share2 className="h-5 w-5" />
        </IconToggle>
      </div>

      <div className="mt-8 grid gap-2 rounded-3xl border border-line bg-surface p-4 text-[13.5px]">
        <p className="kicker mb-1">{t("product.delivery")}</p>
        <p className="flex items-center gap-2"><Truck className="h-4 w-4 text-mint" /> Standard: <strong>{delivery.standard}</strong> <span className="text-ink-2">· free over $100</span></p>
        <p className="flex items-center gap-2"><Zap className="h-4 w-4 text-violet" /> Express: <strong>{delivery.express}</strong></p>
        <p className="mt-2 flex items-start gap-2 text-[12.5px] text-ink-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
          {t("demo.banner")}
        </p>
      </div>
    </div>
  );
}

function IconToggle({ on, label, onClick, children }: { on: boolean; label: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={on}
      title={label}
      className={cn("relative flex h-14 w-14 items-center justify-center rounded-full border transition active:scale-90", on ? "border-violet bg-violet text-white" : "border-line hover:border-line-strong hover:bg-surface")}
    >
      {children}
      {on && <Check className="absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full bg-mint p-0.5 text-on-accent" strokeWidth={3} />}
    </button>
  );
}
