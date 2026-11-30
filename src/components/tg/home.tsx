"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { createElement, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search, ArrowUpRight, Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { ProductCardData } from "@/server/catalog";
import type { TelegramConfig } from "@/lib/telegram/config";
import { useApp } from "@/components/providers/app-context";
import { api } from "@/hooks/use-shop";
import { useRecent } from "@/store/local";
import { iconFor } from "@/components/ui/icon-map";
import { hasWebGL, lowPowerDevice, noopSubscribe } from "@/components/three/webgl";
import { ViewerBoundary } from "@/components/three/viewer-boundary";
import { ProductTile, TgSection } from "./product-tile";
import { useTg } from "./telegram-provider";

const HeroScene = dynamic(() => import("@/components/three/hero-scene"), { ssr: false });

interface Props {
  cfg: TelegramConfig["miniApp"];
  categories: { slug: string; name: string; accent: string; icon: string; count: number; image: string | null }[];
  trending: ProductCardData[];
  recommended: ProductCardData[];
  featured: { title: string; kicker: string; items: ProductCardData[] };
  promos: { code: string; description: string; type: string; value: number; minOrderAmount: number }[];
}

export function TgHome({ cfg, categories, trending, recommended, featured, promos }: Props) {
  const { user, money, reducedMotion } = useApp();
  const { wa, haptic } = useTg();
  const router = useRouter();
  const [q, setQ] = useState("");
  const capable = useSyncExternalStore(noopSubscribe, () => hasWebGL() && !lowPowerDevice(), () => false);
  const show3d = cfg.show3dHero && capable && !reducedMotion;
  const first = (user?.name ?? wa?.initDataUnsafe.user?.first_name ?? "").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div>
      <header className="flex items-center justify-between px-1">
        <div>
          <p className="text-[12px] font-semibold text-ink-2">{greet}{first ? "," : ""}</p>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.04em]">{first || "Welcome"} 👋</h1>
        </div>
        <span className="rounded-full bg-mint/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-mint">Demo</span>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/tg/catalog${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
        }}
        className="mt-4"
      >
        <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 focus-within:border-violet">
          <Search className="h-4 w-4 text-ink-2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, brands…" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-2/60" enterKeyHint="search" aria-label="Search" />
        </label>
      </form>

      <Link href="/tg/catalog" className="relative mt-4 block h-52 overflow-hidden rounded-[28px] border border-line bg-bg-2">
        <div className="blueprint absolute inset-0 opacity-60" aria-hidden />
        <div className="absolute inset-y-0 right-[-18%] w-[78%]">
          {show3d ? (
            <ViewerBoundary fallback={<MiniArt />}>
              <HeroScene />
            </ViewerBoundary>
          ) : (
            <MiniArt />
          )}
        </div>
        <div className="relative flex h-full max-w-[58%] flex-col justify-end p-5">
          <p className="kicker !text-[9px]">Living Commerce</p>
          <p className="mt-1 font-display text-[24px] font-bold uppercase leading-[0.9] tracking-[-0.05em]">The future of shopping is <span className="text-mint">here.</span></p>
          <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-bold">Explore <ArrowUpRight className="h-3.5 w-3.5" /></span>
        </div>
      </Link>

      <div className="no-scrollbar -mx-3 mt-5 flex gap-2 overflow-x-auto px-3">
        {categories.map((c) => (
          <Link key={c.slug} href={`/tg/catalog?category=${c.slug}`} onClick={() => haptic("select")} className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-3.5 text-[13px] font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-full text-on-accent" style={{ background: c.accent }}>
              {createElement(iconFor(c.icon), { className: "h-3.5 w-3.5", "aria-hidden": true })}
            </span>
            {c.name}
          </Link>
        ))}
      </div>

      {cfg.showPromotions && promos.length > 0 && (
        <TgSection title="Demo promotions">
          <div className="no-scrollbar -mx-3 flex snap-x gap-3 overflow-x-auto px-3">
            {promos.map((p, i) => (
              <button
                key={p.code}
                onClick={() => {
                  navigator.clipboard?.writeText(p.code).catch(() => {});
                  haptic("success");
                  toast.success(`${p.code} copied — apply it in your cart`);
                }}
                className="w-[70vw] max-w-[280px] shrink-0 snap-start rounded-[22px] p-4 text-left"
                style={{ background: i % 2 ? "color-mix(in srgb, var(--violet) 22%, transparent)" : "color-mix(in srgb, var(--mint) 18%, transparent)" }}
              >
                <p className="font-display text-[22px] font-bold">{p.type === "PERCENT" ? `${p.value}% off` : p.type === "FIXED" ? `${money(p.value)} off` : "Free shipping"}</p>
                <p className="mt-1 line-clamp-2 text-[12px] text-ink-2">{p.description}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-bg/70 px-2.5 py-1 font-mono text-[12px] font-bold">
                  {p.code} <Copy className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </TgSection>
      )}

      {cfg.showCollections && featured.items.length > 0 && (
        <TgSection title={featured.title} action={<span className="text-[11px] text-ink-2">{featured.kicker}</span>}>
          <Rail items={featured.items} />
        </TgSection>
      )}

      <TgSection title="Trending now" action={<Link href="/tg/catalog?sort=rating" className="text-[12px] font-semibold text-ink-2">All</Link>}>
        <Rail items={trending} />
      </TgSection>

      {cfg.showRecentlyViewed && <RecentlyViewed />}

      <TgSection title="Recommended for you" action={<Sparkles className="h-4 w-4 text-mint" />}>
        <div className="grid grid-cols-2 gap-2.5">
          {recommended.map((p) => (
            <ProductTile key={p.id} p={p} />
          ))}
        </div>
      </TgSection>

      <p className="mt-8 px-2 text-center text-[11px] text-ink-2">DEMONSTRATION MODE — No real payments or deliveries are processed.</p>
    </div>
  );
}

function Rail({ items }: { items: ProductCardData[] }) {
  return (
    <div className="no-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1">
      {items.map((p) => (
        <ProductTile key={p.id} p={p} rail />
      ))}
    </div>
  );
}

function RecentlyViewed() {
  const ids = useRecent((s) => s.ids);
  const key = ids.slice(0, 10).join(",");
  const q = useQuery({ queryKey: ["recent", key], queryFn: () => api<{ items: ProductCardData[] }>(`/api/products/by-ids?ids=${key}`), enabled: ids.length > 0 });
  if (!q.data?.items.length) return null;
  return (
    <TgSection title="Recently viewed">
      <Rail items={q.data.items} />
    </TgSection>
  );
}

function MiniArt() {
  return (
    <svg viewBox="0 0 300 300" className="h-full w-full" aria-hidden>
      <ellipse cx="150" cy="170" rx="120" ry="40" fill="none" stroke="var(--line-strong)" strokeDasharray="3 7" />
      <path d="M118 110 Q118 78 150 78 Q182 78 182 110" fill="none" stroke="var(--text)" strokeWidth="6" strokeLinecap="round" />
      <rect x="98" y="106" width="104" height="120" rx="12" fill="var(--violet)" />
      <rect x="122" y="156" width="56" height="14" rx="3" fill="var(--mint)" />
      <rect x="40" y="150" width="34" height="28" rx="4" fill="#D6A26B" />
      <circle cx="250" cy="150" r="16" fill="var(--text)" opacity=".85" />
    </svg>
  );
}
