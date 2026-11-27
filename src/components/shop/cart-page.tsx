"use client";
import { ArrowRight, Lock } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { useCart } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";
import { EmptyBoxScene, StickLoader } from "@/stickmen/scenes";
import { DragRail } from "@/components/home/trending";
import { CartLines, PromoBox, Totals } from "./cart-parts";

export function CartPageClient({ recommendations }: { recommendations: ProductCardData[] }) {
  const { t } = useApp();
  const cart = useCart();
  const inCart = new Set(cart.data?.items.map((i) => i.productId));
  const cats = new Set(cart.data?.items.map((i) => i.categorySlug));
  // Complementary: same categories as the cart first, never items already in it.
  const complements = [...recommendations.filter((r) => cats.has(r.categorySlug)), ...recommendations.filter((r) => !cats.has(r.categorySlug))].filter((r) => !inCart.has(r.id));

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6">
      <h1 className="font-display text-[clamp(2.4rem,6vw,5rem)] font-bold leading-none tracking-[-0.045em]">{t("cart.title")}</h1>
      {cart.isLoading ? (
        <StickLoader className="py-32" label={t("common.loading")} />
      ) : !cart.data || cart.data.items.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-center">
          <EmptyBoxScene className="h-52 w-72" />
          <p className="mt-4 font-display text-3xl font-semibold">{t("cart.empty")}</p>
          <p className="mt-2 text-ink-2">{t("cart.emptyHint")}</p>
          <Button className="mt-8" size="lg" href="/marketplace" icon={<ArrowRight className="h-4 w-4" />}>
            {t("cart.continue")}
          </Button>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div className="rounded-[28px] border border-line px-5">
            <CartLines cart={cart.data} />
          </div>
          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="space-y-5 rounded-[28px] border border-line bg-surface p-6">
              <PromoBox cart={cart.data} />
              <Totals cart={cart.data} />
              <Button href="/checkout" size="lg" stickman="checkout" className="w-full" icon={<ArrowRight className="h-4 w-4" />}>
                {t("cart.checkout")}
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-[12px] text-ink-2">
                <Lock className="h-3 w-3" /> {t("demo.banner")}
              </p>
            </div>
          </aside>
        </div>
      )}
      {complements.length > 0 && (
        <div className="-mx-4 mt-10 sm:-mx-6">
          <DragRail items={complements.slice(0, 10)} kicker={t("cart.complements")} title={t("cart.complements")} />
        </div>
      )}
    </div>
  );
}
