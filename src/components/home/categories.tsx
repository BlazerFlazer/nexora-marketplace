"use client";
import Link from "next/link";
import { createElement } from "react";
import { ArrowUpRight } from "lucide-react";
import { iconFor } from "@/components/ui/icon-map";
import { useApp } from "@/components/providers/app-context";
import { SectionHead } from "@/components/ui/bits";
import { SafeImage } from "@/components/shop/safe-image";
import { cn } from "@/lib/utils";

export interface CategoryTile {
  slug: string;
  name: string;
  description: string;
  accent: string;
  image: string | null;
  count: number;
  icon: string;
}

/**
 * Bento composition: each slot has its own layout (hero tile, tall, wide, compact),
 * so the twelve categories never read as a grid of identical cards.
 */
const LAYOUT = [
  "hero", "tall", "compact", "compact", "wide", "compact",
  "compact", "tall", "wide", "compact", "compact", "wide",
] as const;

export function CategoryShowcase({ categories }: { categories: CategoryTile[] }) {
  const { t } = useApp();
  return (
    <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:py-28">
      <SectionHead
        kicker={t("home.categoriesKicker")}
        title={t("home.categories")}
        action={
          <Link href="/categories" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
            {t("common.viewAll")} <ArrowUpRight className="h-4 w-4" />
          </Link>
        }
      />
      <div className="grid auto-rows-[150px] grid-cols-2 gap-3 md:grid-cols-4 lg:auto-rows-[170px] lg:grid-cols-6">
        {categories.map((c, i) => (
          <Tile key={c.slug} c={c} kind={LAYOUT[i % LAYOUT.length]!} />
        ))}
      </div>
    </section>
  );
}

function Tile({ c, kind }: { c: CategoryTile; kind: (typeof LAYOUT)[number] }) {
  const { t } = useApp();
  const empty = c.count === 0;
  const span = {
    hero: "col-span-2 row-span-2 lg:col-span-2",
    tall: "row-span-2",
    wide: "col-span-2",
    compact: "",
  }[kind];

  return (
    <Link
      href={`/category/${c.slug}`}
      className={cn(
        "group relative isolate overflow-hidden rounded-[28px] border border-line bg-surface p-5 transition-all duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-line-strong",
        span,
      )}
      style={{ ["--accent" as string]: c.accent }}
    >
      <span className="absolute inset-x-0 bottom-0 -z-10 h-0 bg-[var(--accent)] opacity-15 transition-all duration-700 ease-[var(--ease-out-expo)] group-hover:h-full" />
      {(kind === "hero" || kind === "tall" || kind === "wide") && c.image && (
        <div className={cn("absolute -z-10 transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-110 group-hover:-rotate-3", kind === "wide" ? "bottom-0 right-0 top-0 w-1/2" : "inset-x-0 bottom-0 top-1/3")}>
          <SafeImage src={c.image} alt="" fill sizes="(max-width: 768px) 50vw, 33vw" className="object-contain p-3 drop-shadow-2xl" />
        </div>
      )}
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl text-on-accent transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110" style={{ background: c.accent }}>
            {createElement(iconFor(c.icon), { className: "h-5 w-5", "aria-hidden": true })}
          </span>
          <ArrowUpRight className="h-5 w-5 -translate-x-1 translate-y-1 text-ink-2 opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100" />
        </div>
        <div className={cn("mt-auto", (kind === "hero" || kind === "tall") && c.image && "rounded-2xl bg-surface/80 p-2 backdrop-blur-sm")}>
          <p className={cn("font-display font-semibold leading-none", kind === "hero" ? "text-4xl" : "text-xl")}>{c.name}</p>
          {kind === "hero" && <p className="mt-2 max-w-xs text-sm text-ink-2">{c.description}</p>}
          <p className="mt-1.5 text-[12px] font-semibold text-ink-2">{empty ? t("home.awaiting") : t("home.products", { n: c.count })}</p>
        </div>
      </div>
    </Link>
  );
}
