"use client";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, keepPreviousData } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { LayoutGrid, List, SlidersHorizontal, X, Search, Star } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { api } from "@/hooks/use-shop";
import { ProductCard, ProductCardSkeleton } from "@/components/shop/product-card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CATEGORIES } from "@/lib/catalog/taxonomy";
import { bus } from "@/store/bus";
import { cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

interface Page {
  items: ProductCardData[];
  total: number;
  page: number;
  pages: number;
  facets: { brands: { slug: string; name: string; count: number }[]; minPrice: number; maxPrice: number } | null;
}

const SORTS: [string, DictKey][] = [
  ["featured", "sort.featured"],
  ["price-asc", "sort.priceAsc"],
  ["price-desc", "sort.priceDesc"],
  ["rating", "sort.rating"],
  ["discount", "sort.discount"],
  ["newest", "sort.newest"],
];

const FILTER_KEYS = ["q", "category", "brand", "min", "max", "rating", "discount", "stock", "sort"] as const;

/**
 * Catalog with URL-synchronised filters. Every change replaces the query string (no reload),
 * TanStack Query keeps previous results on screen while the next page of results loads.
 */
export function Catalog({ fixedCategory, title, kicker, initial, presetDiscount }: { fixedCategory?: string; title: string; kicker: string; initial: Page; presetDiscount?: boolean }) {
  const { t } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sheet, setSheet] = useState(false);
  const [qInput, setQInput] = useState(sp.get("q") ?? "");

  const params = useMemo(() => {
    const p = new URLSearchParams();
    for (const k of FILTER_KEYS) {
      const v = sp.get(k);
      if (v) p.set(k, v);
    }
    if (fixedCategory) p.set("category", fixedCategory);
    if (presetDiscount && !p.has("discount")) p.set("discount", "1");
    return p;
  }, [sp, fixedCategory, presetDiscount]);
  const key = params.toString();

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    const id = setTimeout(() => {
      if ((sp.get("q") ?? "") !== qInput.trim()) update({ q: qInput.trim() || null });
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qInput]);

  const query = useInfiniteQuery({
    queryKey: ["catalog", key],
    queryFn: ({ pageParam }) => api<Page>(`/api/products?${key}&page=${pageParam}&per=24${pageParam === 1 ? "&facets=1" : ""}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
    initialData: key === initialKey(fixedCategory, presetDiscount) ? { pages: [initial], pageParams: [1] } : undefined,
    staleTime: 30_000,
  });

  const first = query.data?.pages[0];
  const facets = first?.facets ?? initial.facets;
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = first?.total ?? 0;

  const chips: { label: string; clear: () => void }[] = [];
  if (sp.get("q")) chips.push({ label: `“${sp.get("q")}”`, clear: () => { setQInput(""); update({ q: null }); } });
  if (!fixedCategory && sp.get("category")) chips.push({ label: CATEGORIES.find((c) => c.slug === sp.get("category"))?.name ?? sp.get("category")!, clear: () => update({ category: null }) });
  for (const b of (sp.get("brand") ?? "").split(",").filter(Boolean)) {
    chips.push({ label: facets?.brands.find((x) => x.slug === b)?.name ?? b, clear: () => update({ brand: (sp.get("brand") ?? "").split(",").filter((x) => x !== b).join(",") || null }) });
  }
  if (sp.get("min") || sp.get("max")) chips.push({ label: `$${sp.get("min") ?? 0}–$${sp.get("max") ?? "∞"}`, clear: () => update({ min: null, max: null }) });
  if (sp.get("rating")) chips.push({ label: `${sp.get("rating")}★+`, clear: () => update({ rating: null }) });
  if (sp.get("discount") && !presetDiscount) chips.push({ label: t("catalog.discounted"), clear: () => update({ discount: null }) });
  if (sp.get("stock")) chips.push({ label: t("catalog.inStock"), clear: () => update({ stock: null }) });

  const clearAll = () => {
    setQInput("");
    router.replace(pathname, { scroll: false });
  };

  const filters = <Filters sp={sp} update={update} facets={facets} fixedCategory={fixedCategory} presetDiscount={presetDiscount} />;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-10 sm:px-6 lg:pt-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="kicker mb-3">{kicker}</p>
          <h1 className="font-display text-[clamp(2.4rem,6vw,5rem)] font-bold leading-[0.9] tracking-[-0.045em]">{title}</h1>
        </div>
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          <input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            onFocus={(e) => bus.emit("search:focus", { rect: e.currentTarget.getBoundingClientRect() })}
            onBlur={() => bus.emit("search:blur")}
            placeholder={t("search.placeholder")}
            aria-label={t("nav.search")}
            className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-[15px] outline-none transition focus:border-violet focus:ring-4 focus:ring-violet/15"
          />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label={t("catalog.filters")}>
          <div className="sticky top-24 max-h-[calc(100vh-120px)] overflow-y-auto pr-2 no-scrollbar" data-lenis-prevent>
            {filters}
          </div>
        </aside>

        <div className="min-w-0">
          <div className="sticky top-16 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-2 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur-lg sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
            <button onClick={() => setSheet(true)} className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[13px] font-semibold lg:hidden">
              <SlidersHorizontal className="h-4 w-4" /> {t("catalog.filters")}
              {chips.length > 0 && <span className="rounded-full bg-mint px-1.5 text-[11px] text-on-accent">{chips.length}</span>}
            </button>
            <p className="text-[13px] text-ink-2" aria-live="polite">
              {query.isFetching && !query.isFetchingNextPage ? t("common.loading") : t("catalog.results", { n: total })}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <label className="sr-only" htmlFor="sort">{t("catalog.sort")}</label>
              <select
                id="sort"
                value={sp.get("sort") ?? "featured"}
                onChange={(e) => update({ sort: e.target.value === "featured" ? null : e.target.value })}
                className="h-10 rounded-full border border-line bg-surface px-3 text-[13px] font-semibold outline-none focus:border-violet"
              >
                {SORTS.map(([v, k]) => (
                  <option key={v} value={v}>{t(k)}</option>
                ))}
              </select>
              <div className="hidden rounded-full border border-line p-1 sm:flex" role="radiogroup" aria-label="View">
                {(["grid", "list"] as const).map((v) => (
                  <button key={v} role="radio" aria-checked={view === v} aria-label={t(v === "grid" ? "catalog.grid" : "catalog.list")} onClick={() => setView(v)} className={cn("relative flex h-8 w-8 items-center justify-center rounded-full", view === v ? "text-bg" : "text-ink-2")}>
                    {view === v && <motion.span layoutId="viewtoggle" className="absolute inset-0 rounded-full bg-ink" />}
                    {v === "grid" ? <LayoutGrid className="relative h-4 w-4" /> : <List className="relative h-4 w-4" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <AnimatePresence>
            {chips.length > 0 && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-5 flex flex-wrap items-center gap-2">
                {chips.map((c) => (
                  <button key={c.label} onClick={c.clear} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-[12.5px] font-semibold hover:bg-danger/15 hover:text-danger">
                    {c.label} <X className="h-3 w-3" />
                  </button>
                ))}
                <button onClick={clearAll} className="px-2 text-[12.5px] font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                  {t("catalog.clear")}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {query.isLoading ? (
            <div className={cn("grid gap-3", view === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1")}>
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductCardSkeleton key={i} variant={view} />
              ))}
            </div>
          ) : query.isError ? (
            <div className="rounded-3xl border border-line p-10 text-center">
              <p className="text-ink-2">{t("common.error")}</p>
              <Button className="mt-4" variant="quiet" onClick={() => query.refetch()}>{t("common.retry")}</Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-line-strong p-12 text-center">
              <p className="font-display text-2xl font-semibold">{t("catalog.empty")}</p>
              <Button className="mt-5" variant="quiet" onClick={clearAll}>{t("catalog.clear")}</Button>
            </div>
          ) : (
            <motion.div layout className={cn("grid gap-3", view === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1", query.isPlaceholderData && "opacity-60 transition-opacity")}>
              {items.map((p, i) => (
                <ProductCard key={p.id} p={p} variant={view} priority={i < 4} />
              ))}
            </motion.div>
          )}

          {query.hasNextPage && (
            <div className="mt-10 flex justify-center">
              <Button variant="outline" size="lg" state={query.isFetchingNextPage ? "loading" : "idle"} onClick={() => query.fetchNextPage()}>
                {t("catalog.loadMore")} ({items.length}/{total})
              </Button>
            </div>
          )}
        </div>
      </div>

      <Dialog open={sheet} onClose={() => setSheet(false)} title={t("catalog.filters")} variant="sheet">
        <div className="overflow-y-auto px-5 pb-4">{filters}</div>
        <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
          <Button variant="quiet" onClick={clearAll} className="w-full">{t("catalog.clear")}</Button>
          <Button onClick={() => setSheet(false)} className="w-full">{t("catalog.results", { n: total })}</Button>
        </div>
      </Dialog>
    </div>
  );
}

function initialKey(fixedCategory?: string, presetDiscount?: boolean) {
  const p = new URLSearchParams();
  if (fixedCategory) p.set("category", fixedCategory);
  if (presetDiscount) p.set("discount", "1");
  return p.toString();
}

function Filters({
  sp,
  update,
  facets,
  fixedCategory,
  presetDiscount,
}: {
  sp: URLSearchParams;
  update: (p: Record<string, string | null>) => void;
  facets: Page["facets"];
  fixedCategory?: string;
  presetDiscount?: boolean;
}) {
  const { t, money } = useApp();
  const brands = (sp.get("brand") ?? "").split(",").filter(Boolean);
  const maxP = Math.max(facets?.maxPrice ?? 1000, 10);
  const [range, setRange] = useState<[number, number]>([Number(sp.get("min") ?? 0), Number(sp.get("max") ?? maxP)]);
  const [showAllBrands, setShowAllBrands] = useState(false);

  // Re-sync the slider when the URL or price bounds change (render-phase derivation, no effect).
  const rangeKey = `${sp.get("min")}|${sp.get("max")}|${maxP}`;
  const [lastRangeKey, setLastRangeKey] = useState(rangeKey);
  if (lastRangeKey !== rangeKey) {
    setLastRangeKey(rangeKey);
    setRange([Number(sp.get("min") ?? 0), Number(sp.get("max") ?? maxP)]);
  }

  const commitRange = () => update({ min: range[0] > 0 ? String(range[0]) : null, max: range[1] < maxP ? String(range[1]) : null });
  const visibleBrands = showAllBrands ? facets?.brands ?? [] : (facets?.brands ?? []).slice(0, 8);

  return (
    <div className="space-y-8 py-2">
      {!fixedCategory && (
        <fieldset>
          <legend className="kicker mb-3">{t("catalog.category")}</legend>
          <div className="flex flex-wrap gap-1.5 lg:flex-col lg:items-stretch">
            <FilterPill active={!sp.get("category")} onClick={() => update({ category: null })}>All</FilterPill>
            {CATEGORIES.map((c) => (
              <FilterPill key={c.slug} active={sp.get("category") === c.slug} onClick={() => update({ category: c.slug, brand: null })}>
                <span className="h-2 w-2 rounded-full" style={{ background: c.accent }} /> {c.name}
              </FilterPill>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="kicker mb-3">{t("catalog.price")}</legend>
        <div className="space-y-3 px-1">
          <div className="flex justify-between text-[13px] font-semibold tabular-nums">
            <span>{money(range[0])}</span>
            <span>{money(range[1])}</span>
          </div>
          <div className="relative h-6">
            <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-surface-2" />
            <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-violet" style={{ left: `${(range[0] / maxP) * 100}%`, right: `${100 - (range[1] / maxP) * 100}%` }} />
            <input aria-label="Minimum price" type="range" min={0} max={maxP} value={range[0]} onChange={(e) => setRange([Math.min(Number(e.target.value), range[1] - 1), range[1]])} onPointerUp={commitRange} onKeyUp={commitRange} className="range-thumb pointer-events-none absolute inset-0 w-full appearance-none bg-transparent" />
            <input aria-label="Maximum price" type="range" min={0} max={maxP} value={range[1]} onChange={(e) => setRange([range[0], Math.max(Number(e.target.value), range[0] + 1)])} onPointerUp={commitRange} onKeyUp={commitRange} className="range-thumb pointer-events-none absolute inset-0 w-full appearance-none bg-transparent" />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="kicker mb-3">{t("catalog.rating")}</legend>
        <div className="flex gap-1.5">
          {[4.5, 4, 3].map((r) => (
            <FilterPill key={r} active={sp.get("rating") === String(r)} onClick={() => update({ rating: sp.get("rating") === String(r) ? null : String(r) })}>
              <Star className="h-3 w-3 fill-current" /> {r}+
            </FilterPill>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="kicker mb-3">Availability</legend>
        {!presetDiscount && <Toggle label={t("catalog.discounted")} checked={!!sp.get("discount")} onChange={(v) => update({ discount: v ? "1" : null })} />}
        <Toggle label={t("catalog.inStock")} checked={!!sp.get("stock")} onChange={(v) => update({ stock: v ? "1" : null })} />
      </fieldset>

      {facets && facets.brands.length > 0 && (
        <fieldset>
          <legend className="kicker mb-3">{t("catalog.brand")}</legend>
          <div className="space-y-1">
            {visibleBrands.map((b) => {
              const on = brands.includes(b.slug);
              return (
                <label key={b.slug} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-[13.5px] hover:bg-surface">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => update({ brand: (on ? brands.filter((x) => x !== b.slug) : [...brands, b.slug]).join(",") || null })}
                    className="h-4 w-4 rounded accent-[var(--violet)]"
                  />
                  <span className="flex-1 truncate">{b.name}</span>
                  <span className="text-[11px] tabular-nums text-ink-2">{b.count}</span>
                </label>
              );
            })}
          </div>
          {facets.brands.length > 8 && (
            <button onClick={() => setShowAllBrands((s) => !s)} className="mt-2 px-2 text-[12.5px] font-semibold text-ink-2 hover:text-ink">
              {showAllBrands ? "Show fewer" : `Show all ${facets.brands.length}`}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-left text-[13px] font-semibold transition lg:rounded-xl", active ? "bg-ink text-bg" : "text-ink-2 hover:bg-surface hover:text-ink")}>
      {children}
    </button>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px]">
      {label}
      <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cn("relative h-6 w-11 rounded-full transition-colors", checked ? "bg-mint" : "bg-surface-2")}>
        <span className={cn("absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all duration-300 ease-[var(--ease-spring)]", checked ? "left-6" : "left-1")} />
      </button>
    </label>
  );
}
