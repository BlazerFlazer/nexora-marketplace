"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, ArrowRight } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { api, useWishlist } from "@/hooks/use-shop";
import { useGuestWishlist } from "@/store/local";
import { ProductCard, ProductCardSkeleton } from "./product-card";
import { Button } from "@/components/ui/button";

export function WishlistClient({ embedded }: { embedded?: boolean }) {
  const { t, user } = useApp();
  const wl = useWishlist();
  const guest = useGuestWishlist();
  const qc = useQueryClient();
  const merged = useRef(false);

  // After sign-in, fold any guest-saved items into the account once.
  useEffect(() => {
    if (!user || merged.current || guest.ids.length === 0) return;
    merged.current = true;
    api("/api/wishlist/merge", { method: "POST", json: { ids: guest.ids } }).then(() => {
      guest.clear();
      qc.invalidateQueries({ queryKey: ["wishlist"] });
    });
  }, [user, guest, qc]);

  const key = wl.ids.join(",");
  const q = useQuery({
    queryKey: ["wishlist-items", key],
    queryFn: () => api<{ items: ProductCardData[] }>(`/api/products/by-ids?ids=${key}`),
    enabled: wl.ids.length > 0,
  });

  return (
    <div className={embedded ? "" : "mx-auto max-w-[1440px] px-4 pt-10 sm:px-6"}>
      {!embedded && (
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-[clamp(2.4rem,6vw,5rem)] font-bold leading-none tracking-[-0.045em]">{t("nav.wishlist")}</h1>
          {!user && (
            <p className="max-w-sm text-[13px] text-ink-2">
              Saved on this device. <Link href="/login?next=/wishlist" className="font-semibold text-ink underline underline-offset-4">Sign in</Link> to keep it in your account and earn XP.
            </p>
          )}
        </div>
      )}
      {wl.ids.length === 0 ? (
        <div className="flex flex-col items-center rounded-[32px] border border-dashed border-line-strong py-20 text-center">
          <svg viewBox="0 0 120 80" className="h-28 w-40 text-ink" aria-hidden>
            <g className="nx-carry">
              <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" transform="translate(30 72)">
                <path d="M0 -10 L-5 0 M0 -10 L5 -1 M0 -10 L0 -23 M0 -21 L8 -26 M0 -21 L7 -28" />
              </g>
              <circle cx="30" cy="45" r="3.6" fill="currentColor" />
              <path d="M44 34 c-6 -8 -16 -2 -10 6 l10 9 l10 -9 c6 -8 -4 -14 -10 -6z" className="fill-violet" />
            </g>
          </svg>
          <p className="mt-4 font-display text-2xl font-semibold">Nothing saved yet</p>
          <p className="mt-1 text-ink-2">Tap the heart on anything you like — a stickman will carry it here.</p>
          <Button className="mt-6" href="/marketplace" icon={<ArrowRight className="h-4 w-4" />}>
            {t("cart.continue")}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {q.isLoading
            ? wl.ids.slice(0, 8).map((id) => <ProductCardSkeleton key={id} />)
            : q.data?.items.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
      {wl.ids.length > 0 && (
        <p className="mt-6 flex items-center gap-1.5 text-[12px] text-ink-2">
          <Heart className="h-3 w-3" /> {wl.ids.length} saved
        </p>
      )}
    </div>
  );
}
