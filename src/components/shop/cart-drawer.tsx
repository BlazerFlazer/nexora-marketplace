"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-context";
import { useCart } from "@/hooks/use-shop";
import { useUi } from "@/store/local";
import { EmptyBoxScene, StickLoader } from "@/stickmen/scenes";
import { CartLines, PromoBox, Totals } from "./cart-parts";

export function CartDrawer() {
  const { t } = useApp();
  const open = useUi((s) => s.cartOpen);
  const setOpen = useUi((s) => s.setCartOpen);
  const pathname = usePathname();
  const cart = useCart();

  useEffect(() => setOpen(false), [pathname, setOpen]);

  return (
    <Dialog open={open} onClose={() => setOpen(false)} title={`${t("cart.title")} · ${cart.data?.quote.itemCount ?? 0}`} variant="drawer">
      <div className="flex min-h-0 flex-1 flex-col" data-lenis-prevent>
        {cart.isLoading ? (
          <StickLoader label={t("common.loading")} className="m-auto" />
        ) : cart.isError ? (
          <div className="m-auto p-6 text-center">
            <p className="text-ink-2">{t("common.error")}</p>
            <Button className="mt-4" variant="quiet" onClick={() => cart.refetch()}>
              {t("common.retry")}
            </Button>
          </div>
        ) : !cart.data || cart.data.items.length === 0 ? (
          <div className="m-auto flex flex-col items-center px-6 text-center">
            <EmptyBoxScene />
            <p className="mt-2 font-display text-2xl font-semibold">{t("cart.empty")}</p>
            <p className="mt-1 text-sm text-ink-2">{t("cart.emptyHint")}</p>
            <Button className="mt-6" href="/marketplace" icon={<ArrowRight className="h-4 w-4" />}>
              {t("cart.continue")}
            </Button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5">
              <CartLines cart={cart.data} compact />
            </div>
            <div className="space-y-4 border-t border-line bg-bg-2 px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
              <PromoBox cart={cart.data} />
              <Totals cart={cart.data} />
              <div className="grid grid-cols-2 gap-2">
                <Button href="/cart" variant="outline" className="w-full">
                  {t("cart.viewCart")}
                </Button>
                <Button href="/checkout" stickman="checkout" className="w-full" icon={<ArrowRight className="h-4 w-4" />}>
                  {t("cart.checkout")}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
