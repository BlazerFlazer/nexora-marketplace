"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, keepPreviousData } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { api } from "@/hooks/use-shop";
import { CATEGORIES } from "@/lib/catalog/taxonomy";
import { Dialog } from "@/components/ui/dialog";
import { ProductTile, TileSkeleton } from "./product-tile";
import { useTg } from "./telegram-provider";
import { cn } from "@/lib/utils";

interface Page { items: ProductCardData[]; total: number; page: number; pages: number }

const SORTS = [
  ["featured", "Featured"],
  ["price-asc", "Price ↑"],
  ["price-desc", "Price ↓"],
  ["rating", "Top rated"],
  ["discount", "Biggest deal"],
  ["newest", "Newest"],
] as const;

/** Mobile catalog: the same /api/products endpoint and URL params as the web marketplace. */
export function TgCatalog() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { haptic } = useTg();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [sheet, setSheet] = useState(false);
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`, { scroll: false });
  };

  useEffect(() => {
    const id = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q.trim()) update({ q: q.trim() || null });
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const params = new URLSearchParams();
  for (const k of ["q", "category", "min", "max", "sort", "discount"]) {
    const v = sp.get(k);
    if (v) params.set(k, v);
  }
  const key = params.toString();
  const query = useInfiniteQuery({
    queryKey: ["tg-catalog", key],
    queryFn: ({ pageParam }) => api<Page>(`/api/products?${key}&page=${pageParam}&per=20`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const category = sp.get("category");

  return (
    <div>
      <div className="sticky top-[var(--tg-safe-top,0px)] z-30 -mx-3 bg-bg/90 px-3 pb-2 pt-1 backdrop-blur-lg">
        <div className="flex gap-2">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 focus-within:border-violet">
            <Search className="h-4 w-4 shrink-0 text-ink-2" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" enterKeyHint="search" aria-label="Search products" />
            {q && <button onClick={() => setQ("")} aria-label="Clear search"><X className="h-4 w-4 text-ink-2" /></button>}
          </label>
          <button onClick={() => setSheet(true)} aria-label="Filters and sorting" className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-surface">
            <SlidersHorizontal className="h-4 w-4" />
            {(sp.get("min") || sp.get("max") || (sp.get("sort") && sp.get("sort") !== "featured")) && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-mint" />}
          </button>
        </div>
        <div className="no-scrollbar -mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3">
          <Chip active={!category} onClick={() => { haptic("select"); update({ category: null }); }}>All</Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c.slug} active={category === c.slug} onClick={() => { haptic("select"); update({ category: c.slug }); }}>
              {c.name}
            </Chip>
          ))}
        </div>
      </div>

      <p className="mb-2 mt-1 px-1 text-[12px] text-ink-2" aria-live="polite">{query.isLoading ? "Loading…" : `${total} products`}</p>
      {query.isLoading ? (
        <div className="grid grid-cols-2 gap-2.5">{Array.from({ length: 6 }).map((_, i) => <TileSkeleton key={i} />)}</div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong p-10 text-center text-ink-2">Nothing matches. Try another word or category.</div>
      ) : (
        <div className={cn("grid grid-cols-2 gap-2.5 transition-opacity", query.isPlaceholderData && "opacity-60")}>
          {items.map((p) => <ProductTile key={p.id} p={p} />)}
        </div>
      )}
      {query.hasNextPage && (
        <button onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage} className="mt-4 h-12 w-full rounded-2xl border border-line text-[14px] font-semibold disabled:opacity-50">
          {query.isFetchingNextPage ? "Loading…" : `Show more (${items.length}/${total})`}
        </button>
      )}

      <Dialog open={sheet} onClose={() => setSheet(false)} title="Sort & filter" variant="sheet">
        <div className="space-y-5 px-5 pb-6 pt-2">
          <div>
            <p className="kicker mb-2">Sort</p>
            <div className="grid grid-cols-3 gap-1.5">
              {SORTS.map(([v, l]) => (
                <Chip key={v} active={(sp.get("sort") ?? "featured") === v} onClick={() => update({ sort: v === "featured" ? null : v })}>{l}</Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="kicker mb-2">Price (USD, after discount)</p>
            <div className="flex items-center gap-2">
              <input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Min" aria-label="Minimum price" className="h-11 w-full rounded-xl border border-line bg-surface px-3 outline-none focus:border-violet" />
              <span className="text-ink-2">—</span>
              <input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Max" aria-label="Maximum price" className="h-11 w-full rounded-xl border border-line bg-surface px-3 outline-none focus:border-violet" />
            </div>
          </div>
          <label className="flex items-center justify-between text-[14px] font-semibold">
            On sale only
            <input type="checkbox" checked={!!sp.get("discount")} onChange={(e) => update({ discount: e.target.checked ? "1" : null })} className="h-5 w-5 accent-[var(--mint)]" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { setMin(""); setMax(""); router.replace(pathname, { scroll: false }); setSheet(false); }} className="h-12 rounded-2xl border border-line font-semibold">Reset</button>
            <button onClick={() => { update({ min: min || null, max: max || null }); setSheet(false); haptic("light"); }} className="h-12 rounded-2xl bg-ink font-bold text-bg">Apply</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={cn("shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition", active ? "bg-ink text-bg" : "border border-line bg-surface text-ink-2")}>
      {children}
    </button>
  );
}
