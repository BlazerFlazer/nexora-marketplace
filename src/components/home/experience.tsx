"use client";
import { useRef, useState } from "react";
import { MousePointer2, PackageCheck, ShoppingBag, Heart } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { useAddToCart, useWishlist } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";
import { SectionHead } from "@/components/ui/bits";
import { SafeImage } from "@/components/shop/safe-image";
import { DeliveryScene } from "@/stickmen/scenes";
import { cn } from "@/lib/utils";

/**
 * A small working stage that demonstrates the marketplace's living mechanics with a real product:
 * bring the cursor near the buttons and the stickmen respond; clicking really adds to cart / wishlist.
 */
export function ExperienceSection({ product }: { product: ProductCardData | null }) {
  const { t, money } = useApp();
  const add = useAddToCart();
  const wl = useWishlist();
  const btn = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "success">("idle");
  const steps = [
    { icon: MousePointer2, title: "Approach", body: "Move your cursor toward a button. A nearby stickman notices, runs over and climbs onto its edge." },
    { icon: ShoppingBag, title: "Commit", body: "Click Add to cart. A parcel appears, gets picked up and is carried all the way to the bag icon." },
    { icon: PackageCheck, title: "Celebrate", body: "Finish a demo checkout and the crew celebrates. Orders then travel a simulated timeline." },
  ];

  return (
    <section className="relative overflow-hidden border-y border-line bg-bg-2 py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <SectionHead kicker={t("home.experienceKicker")} title={t("home.experience")} className="mb-10" />
          <ol className="space-y-6">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface font-mono text-sm">0{i + 1}</span>
                <div>
                  <p className="flex items-center gap-2 font-display text-xl font-semibold">
                    <s.icon className="h-4 w-4 text-mint" /> {s.title}
                  </p>
                  <p className="mt-1 max-w-md text-[15px] leading-relaxed text-ink-2">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative rounded-[36px] border border-line bg-bg p-4 sm:p-8">
          <div className="blueprint absolute inset-0 rounded-[36px] opacity-50" aria-hidden />
          <div className="relative">
            <div className="mb-4 flex items-center justify-between">
              <span className="kicker">Live stage</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/10 px-2.5 py-1 text-[11px] font-bold text-mint">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" /> Interactive
              </span>
            </div>
            {product ? (
              <div className="grid items-center gap-6 sm:grid-cols-[200px_1fr]">
                <div className="relative mx-auto aspect-square w-48 overflow-hidden rounded-3xl bg-surface">
                  <SafeImage src={product.thumbnail} alt={product.title} fill sizes="200px" className="object-contain p-5" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-2">{product.brand ?? product.category}</p>
                  <p className="font-display text-2xl font-semibold leading-tight">{product.title}</p>
                  <p className="mt-2 font-display text-xl tabular-nums">{money(product.finalPrice)}</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Button
                      ref={btn}
                      stickman="cart"
                      state={state}
                      icon={<ShoppingBag className="h-4 w-4" />}
                      onClick={async () => {
                        setState("loading");
                        try {
                          await add.add(product, 1, btn.current);
                          setState("success");
                        } catch {
                          setState("idle");
                        }
                        setTimeout(() => setState("idle"), 1400);
                      }}
                    >
                      {t("product.addToCart")}
                    </Button>
                    <Button
                      variant="quiet"
                      stickman="wishlist"
                      onClick={(e) => wl.toggle.mutate({ productId: product.id, el: e.currentTarget })}
                      icon={<Heart className={cn("h-4 w-4", wl.has(product.id) && "fill-violet text-violet")} />}
                    >
                      {t("product.wishlist")}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-ink-2">The catalog is syncing — the stage will appear once products arrive.</p>
            )}
            <DeliveryScene className="mt-10" />
            <p className="mt-3 text-[12px] text-ink-2">Stickmen never block clicks. Turn them off anytime in account settings or with reduced motion.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
