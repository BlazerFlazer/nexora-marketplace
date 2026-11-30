"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ProductCardData } from "@/server/catalog";
import { api, useWishlist } from "@/hooks/use-shop";
import { ProductTile, TileSkeleton } from "@/components/tg/product-tile";

export default function MiniAppWishlist() {
  const wl = useWishlist();
  const key = wl.ids.join(",");
  const q = useQuery({ queryKey: ["wishlist-items", key], queryFn: () => api<{ items: ProductCardData[] }>(`/api/products/by-ids?ids=${key}`), enabled: wl.ids.length > 0 });
  return (
    <div>
      <h1 className="px-1 font-display text-[26px] font-bold tracking-[-0.04em]">Saved</h1>
      <p className="px-1 text-[13px] text-ink-2">Synced with your NEXORA account on the web.</p>
      {wl.ids.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-line-strong p-10 text-center">
          <p className="font-display text-xl font-semibold">Nothing saved yet</p>
          <p className="mt-1 text-[13px] text-ink-2">Tap the heart on any product.</p>
          <Link href="/tg/catalog" className="mt-5 inline-flex h-11 items-center rounded-2xl bg-ink px-5 font-bold text-bg">Browse catalog</Link>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {q.isLoading ? wl.ids.slice(0, 6).map((id) => <TileSkeleton key={id} />) : q.data?.items.map((p) => <ProductTile key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
