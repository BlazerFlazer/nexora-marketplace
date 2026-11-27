"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Heart, ShoppingBag } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge, Price, Rating } from "@/components/ui/bits";
import { useApp } from "@/components/providers/app-context";
import { api, useAddToCart, useWishlist } from "@/hooks/use-shop";
import { useUi } from "@/store/local";
import { StickLoader } from "@/stickmen/scenes";
import { SafeImage } from "./safe-image";
import { cn } from "@/lib/utils";

interface QV {
  id: string; slug: string; title: string; description: string; brand: string | null; category: string; thumbnail: string;
  images: string[]; price: string; finalPrice: string; discountPercent: number; rating: number; reviewCount: number; stock: number;
}

export function QuickView() {
  const { t } = useApp();
  const slug = useUi((s) => s.quickView);
  const close = useUi((s) => s.setQuickView);
  const q = useQuery({ queryKey: ["qv", slug], queryFn: () => api<QV>(`/api/products/${slug}`), enabled: !!slug });
  return (
    <Dialog open={!!slug} onClose={() => close(null)} title={q.data?.title ?? t("product.quickView")} hideTitle>
      {q.isLoading || !q.data ? (
        <div className="flex h-80 items-center justify-center">{q.isError ? <p className="text-ink-2">{t("common.error")}</p> : <StickLoader label={t("common.loading")} />}</div>
      ) : (
        <QuickBody p={q.data} onDone={() => close(null)} />
      )}
    </Dialog>
  );
}

function QuickBody({ p, onDone }: { p: QV; onDone: () => void }) {
  const { t } = useApp();
  const [img, setImg] = useState(0);
  const add = useAddToCart();
  const wl = useWishlist();
  const btn = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "success">("idle");
  return (
    <div className="grid gap-6 p-5 pt-3 md:grid-cols-2 md:p-8">
      <div>
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-surface">
          <SafeImage src={p.images[img] ?? p.thumbnail} alt={p.title} fill sizes="(max-width:768px) 90vw, 440px" className="object-contain p-8" />
        </div>
        {p.images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
            {p.images.map((src, i) => (
              <button key={src} onClick={() => setImg(i)} aria-label={`Image ${i + 1}`} className={cn("relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-surface", i === img ? "border-mint" : "border-line")}>
                <SafeImage src={src} alt="" fill sizes="64px" className="object-contain p-1.5" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{p.category}</Badge>
          {p.discountPercent >= 1 && <Badge tone="mint">{t("product.off", { n: Math.round(p.discountPercent) })}</Badge>}
        </div>
        <p className="mt-4 text-[12px] font-semibold uppercase tracking-wider text-ink-2">{p.brand}</p>
        <h3 className="font-display text-3xl font-semibold leading-tight">{p.title}</h3>
        <div className="mt-2">
          <Rating value={p.rating} count={p.reviewCount} />
        </div>
        <div className="mt-5">
          <Price final={p.finalPrice} original={p.price} discount={p.discountPercent} size="lg" />
        </div>
        <p className="mt-4 line-clamp-4 text-[14px] leading-relaxed text-ink-2">{p.description}</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          <Button
            ref={btn}
            stickman="cart"
            state={state}
            disabled={p.stock <= 0}
            icon={<ShoppingBag className="h-4 w-4" />}
            onClick={async () => {
              setState("loading");
              try {
                await add.add(p, 1, btn.current);
                setState("success");
                setTimeout(() => setState("idle"), 1200);
              } catch {
                setState("idle");
              }
            }}
          >
            {p.stock > 0 ? t("product.addToCart") : t("product.outOfStock")}
          </Button>
          <Button variant="quiet" onClick={(e) => wl.toggle.mutate({ productId: p.id, el: e.currentTarget })} icon={<Heart className={cn("h-4 w-4", wl.has(p.id) && "fill-violet text-violet")} />}>
            {t("product.wishlist")}
          </Button>
        </div>
        <Link href={`/product/${p.slug}`} onClick={onDone} className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink">
          Full details <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
