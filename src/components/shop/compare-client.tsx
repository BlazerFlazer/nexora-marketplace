"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, ArrowRight, Trophy } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { api, reportXp, useAddToCart } from "@/hooks/use-shop";
import { useCompare } from "@/store/local";
import { Button } from "@/components/ui/button";
import { Rating } from "@/components/ui/bits";
import { CompareScene, StickLoader } from "@/stickmen/scenes";
import { SafeImage } from "./safe-image";
import { cn } from "@/lib/utils";

type Item = ProductCardData & { description: string; specs: { label: string; value: string }[] };

export function CompareClient() {
  const { t, money } = useApp();
  const { ids, remove, clear } = useCompare();
  const add = useAddToCart();
  const key = ids.join(",");
  const q = useQuery({ queryKey: ["compare", key], queryFn: () => api<{ items: Item[] }>(`/api/products/compare?ids=${key}`), enabled: ids.length > 0 });
  const items = q.data?.items ?? [];

  useEffect(() => {
    if (items.length >= 2) reportXp("compare", [...ids].sort().join(",").slice(0, 200));
  }, [items.length, ids]);

  const best = (fn: (i: Item) => number, dir: "max" | "min") => {
    if (items.length < 2) return null;
    const vals = items.map(fn);
    const target = dir === "max" ? Math.max(...vals) : Math.min(...vals);
    return items[vals.indexOf(target)]?.id ?? null;
  };
  const cheapest = best((i) => Number(i.finalPrice), "min");
  const topRated = best((i) => i.rating, "max");
  const biggestDeal = best((i) => i.discountPercent, "max");
  const labels = Array.from(new Set(items.flatMap((i) => i.specs.map((s) => s.label)))).filter((l) => l !== "Brand").slice(0, 10);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker mb-3">Side by side · up to 4</p>
          <h1 className="font-display text-[clamp(2.4rem,6vw,5rem)] font-bold leading-none tracking-[-0.045em]">{t("nav.compare")}</h1>
        </div>
        <CompareScene />
      </div>

      {ids.length === 0 ? (
        <div className="rounded-[32px] border border-dashed border-line-strong p-14 text-center">
          <p className="font-display text-2xl font-semibold">Pick two or more products to compare</p>
          <p className="mt-1 text-ink-2">Use the scale icon on any product card.</p>
          <Button className="mt-6" href="/marketplace" icon={<ArrowRight className="h-4 w-4" />}>{t("nav.marketplace")}</Button>
        </div>
      ) : q.isLoading ? (
        <StickLoader className="py-24" label={t("common.loading")} />
      ) : (
        <>
          <div className="no-scrollbar overflow-x-auto" data-lenis-prevent>
            <table className="w-full min-w-[640px] border-separate border-spacing-x-2 text-left text-[14px]">
              <thead>
                <tr>
                  <th className="w-40" scope="col"><span className="sr-only">Attribute</span></th>
                  {items.map((i) => (
                    <th key={i.id} scope="col" className="align-top font-normal">
                      <div className="relative rounded-3xl border border-line bg-surface p-3">
                        <button onClick={() => remove(i.id)} aria-label={`Remove ${i.title}`} className="absolute right-2 top-2 z-10 rounded-full bg-bg/80 p-1.5 hover:bg-danger hover:text-white"><X className="h-3.5 w-3.5" /></button>
                        <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface-2">
                          <SafeImage src={i.thumbnail} alt={i.title} fill sizes="240px" className="object-contain p-4" />
                        </div>
                        <Link href={`/product/${i.slug}`} className="mt-3 line-clamp-2 font-semibold hover:text-mint">{i.title}</Link>
                        <Button size="sm" className="mt-3 w-full" stickman="cart" disabled={i.stock <= 0} onClick={(e) => add.add(i, 1, e.currentTarget)}>{t("product.addToCart")}</Button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <Row label={t("catalog.price")} items={items} render={(i) => <span className="font-display text-lg font-semibold">{money(i.finalPrice)}</span>} winner={cheapest} winLabel="Lowest" />
                <Row label={t("catalog.rating")} items={items} render={(i) => <Rating value={i.rating} count={i.reviewCount} />} winner={topRated} winLabel="Top rated" />
                <Row label="Discount" items={items} render={(i) => (i.discountPercent ? `${Math.round(i.discountPercent)}%` : "—")} winner={biggestDeal} winLabel="Best deal" />
                <Row label={t("catalog.brand")} items={items} render={(i) => i.brand ?? "—"} />
                <Row label={t("catalog.category")} items={items} render={(i) => i.category} />
                <Row label="Stock" items={items} render={(i) => (i.stock > 0 ? `${i.stock} (demo)` : t("product.outOfStock"))} />
                {labels.map((l) => (
                  <Row key={l} label={l} items={items} render={(i) => i.specs.find((s) => s.label === l)?.value ?? "—"} />
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={clear} className="mt-6 text-[13px] font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline">Clear comparison</button>
        </>
      )}
    </div>
  );
}

function Row({ label, items, render, winner, winLabel }: { label: string; items: Item[]; render: (i: Item) => React.ReactNode; winner?: string | null; winLabel?: string }) {
  return (
    <tr>
      <th scope="row" className="py-3 align-top text-[12px] font-semibold uppercase tracking-wider text-ink-2">{label}</th>
      {items.map((i) => (
        <td key={i.id} className={cn("rounded-2xl px-3 py-3 align-top", winner === i.id && "bg-mint/10")}>
          {render(i)}
          {winner === i.id && (
            <span className="mt-1 flex items-center gap-1 text-[11px] font-bold text-mint"><Trophy className="h-3 w-3" /> {winLabel}</span>
          )}
        </td>
      ))}
    </tr>
  );
}
