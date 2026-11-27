"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { Search, ArrowUpRight, CornerDownLeft, X } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { useUi } from "@/store/local";
import { api } from "@/hooks/use-shop";
import { bus } from "@/store/bus";
import { SafeImage } from "./safe-image";
import { cn } from "@/lib/utils";

interface Suggest {
  products: { slug: string; title: string; thumbnail: string; finalPrice: string }[];
  categories: { slug: string; name: string }[];
  brands: { slug: string; name: string }[];
}

/** Command-bar style search with live suggestions and full keyboard navigation. */
export function SearchOverlay() {
  const { t, money } = useApp();
  const open = useUi((s) => s.searchOpen);
  const setOpen = useUi((s) => s.setSearchOpen);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 160);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        setOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      input.current?.focus();
      if (input.current) bus.emit("search:focus", { rect: input.current.getBoundingClientRect() });
    }, 220);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", esc);
      bus.emit("search:blur");
    };
  }, [open, setOpen]);

  const s = useQuery({
    queryKey: ["suggest", debounced],
    queryFn: () => api<Suggest>(`/api/search/suggest?q=${encodeURIComponent(debounced)}`),
    enabled: open && debounced.length >= 2,
    staleTime: 60_000,
  });

  const options = [
    ...(s.data?.products ?? []).map((p) => ({ key: `p-${p.slug}`, href: `/product/${p.slug}`, label: p.title, sub: money(p.finalPrice), img: p.thumbnail })),
    ...(s.data?.categories ?? []).map((c) => ({ key: `c-${c.slug}`, href: `/category/${c.slug}`, label: c.name, sub: t("catalog.category"), img: null })),
    ...(s.data?.brands ?? []).map((b) => ({ key: `b-${b.slug}`, href: `/marketplace?brand=${b.slug}`, label: b.name, sub: t("catalog.brand"), img: null })),
  ];

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };
  const submit = () => {
    const pick = options[active];
    if (pick && debounced === q.trim() && active >= 0 && options.length) go(pick.href);
    else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[65]">
          <motion.div className="absolute inset-0 bg-bg/70 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.search")}
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative mx-auto mt-[12vh] w-[min(720px,calc(100vw-24px))] overflow-hidden rounded-3xl border border-line-strong bg-bg-2 shadow-[var(--shadow)]"
            data-lenis-prevent
          >
            <div className="flex items-center gap-3 border-b border-line px-5">
              <Search className="h-5 w-5 text-ink-2" aria-hidden />
              <input
                ref={input}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, options.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, -1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    submit();
                  }
                }}
                placeholder={t("search.placeholder")}
                className="h-16 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-ink-2/60"
                role="combobox"
                aria-expanded={options.length > 0}
                aria-controls="search-list"
                aria-activedescendant={options[active] ? `opt-${options[active]!.key}` : undefined}
                aria-autocomplete="list"
              />
              <button onClick={() => setOpen(false)} aria-label={t("common.close")} className="rounded-full p-2 hover:bg-surface-2">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[56vh] overflow-y-auto p-2">
              {debounced.length < 2 ? (
                <div className="p-4">
                  <p className="kicker mb-3">{t("search.suggestions")}</p>
                  <div className="flex flex-wrap gap-2">
                    {["iPhone", "Watch", "Perfume", "Sofa", "Laptop", "Sneakers", "Mascara"].map((w) => (
                      <button key={w} onClick={() => setQ(w)} className="rounded-full border border-line px-3 py-1.5 text-[13px] hover:border-line-strong hover:bg-surface">
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              ) : s.isLoading ? (
                <div className="space-y-2 p-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="skeleton h-14 rounded-2xl" />
                  ))}
                </div>
              ) : options.length === 0 ? (
                <p className="p-6 text-center text-ink-2">{t("search.noResults")}</p>
              ) : (
                <ul id="search-list" role="listbox">
                  {options.map((o, i) => (
                    <li key={o.key} id={`opt-${o.key}`} role="option" aria-selected={i === active}>
                      <button
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(o.href)}
                        className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors", i === active ? "bg-surface-2" : "hover:bg-surface")}
                      >
                        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-2">
                          {o.img ? <SafeImage src={o.img} alt="" fill sizes="44px" className="object-contain p-1" /> : <ArrowUpRight className="h-4 w-4 text-ink-2" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">{o.label}</span>
                          <span className="block text-[12px] text-ink-2">{o.sub}</span>
                        </span>
                        {i === active && <CornerDownLeft className="h-4 w-4 text-ink-2" />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {q.trim().length >= 2 && (
              <button onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)} className="flex w-full items-center justify-between border-t border-line px-5 py-3 text-[13px] font-semibold text-ink-2 hover:text-ink">
                See all results for “{q.trim()}” <ArrowUpRight className="h-4 w-4" />
              </button>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
