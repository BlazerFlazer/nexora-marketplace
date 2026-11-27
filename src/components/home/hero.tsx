"use client";
import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-context";
import { ScrollIndicator } from "@/stickmen/scenes";
import { hasWebGL, lowPowerDevice, noopSubscribe } from "@/components/three/webgl";
import { ViewerBoundary } from "@/components/three/viewer-boundary";
import { getLenis } from "@/components/motion/smooth-scroll";
import { reportXp } from "@/hooks/use-shop";
import { Counter } from "@/components/ui/bits";

const HeroScene = dynamic(() => import("@/components/three/hero-scene"), { ssr: false });

export function Hero({
  headline,
  description,
  primary,
  secondary,
  productCount,
  categoryCount,
}: {
  headline: string;
  description: string;
  primary: string;
  secondary: string;
  productCount: number;
  categoryCount: number;
}) {
  const { t, reducedMotion } = useApp();
  const capable = useSyncExternalStore(noopSubscribe, () => hasWebGL() && !lowPowerDevice(), () => null);
  const mode: "pending" | "3d" | "static" = capable === null ? "pending" : capable && !reducedMotion ? "3d" : "static";
  const [ready, setReady] = useState(false);


  const words = headline.split(" ");

  return (
    <section className="relative isolate flex min-h-[calc(100svh-108px)] flex-col overflow-hidden" aria-label="Hero">
      <div className="blueprint pointer-events-none absolute inset-0 -z-20 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="absolute inset-x-0 top-0 -z-10 h-[40svh] sm:inset-0 sm:h-auto lg:left-[40%]">
        {mode === "3d" && (
          <ViewerBoundary fallback={<StaticHero />}>
            <HeroScene onReady={() => setReady(true)} />
          </ViewerBoundary>
        )}
        {(mode === "static" || (mode === "3d" && !ready)) && <StaticHero />}
      </div>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-end px-4 pb-10 pt-16 sm:px-6 lg:justify-center lg:pb-16">
        <p className="kicker rise mb-6 flex items-center gap-2" style={{ animationDelay: "0.05s" }}>
          <Sparkles className="h-3.5 w-3.5 text-mint" /> Living Commerce · Demo marketplace
        </p>
        <h1 className="font-display max-w-[11ch] text-[clamp(3.1rem,9.2vw,9.4rem)] font-bold uppercase leading-[0.86] tracking-[-0.055em]">
          {words.map((w, i) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.06em] align-bottom">
              <span className="rise inline-block" style={{ animationDelay: `${0.12 + i * 0.08}s` }}>
                {i === words.length - 1 ? <span className="text-mint">{w}</span> : w}
                {i < words.length - 1 && " "}
              </span>
            </span>
          ))}
        </h1>
        <p className="rise mt-7 max-w-md text-[17px] leading-relaxed text-ink-2 sm:text-lg" style={{ animationDelay: "0.6s" }}>
          {description}
        </p>
        <div className="rise mt-9 flex flex-wrap items-center gap-3" style={{ animationDelay: "0.72s" }}>
          <Button href="/marketplace" size="lg" icon={<ArrowRight className="h-4 w-4" />}>
            {primary}
          </Button>
          <Button href="/collections" size="lg" variant="outline" icon={<ArrowRight className="h-4 w-4" />}>
            {secondary}
          </Button>
        </div>

        <div className="rise mt-14 flex flex-wrap items-end justify-between gap-8" style={{ animationDelay: "0.85s" }}>
          <dl className="flex gap-10">
            <div>
              <dt className="kicker">Products synced</dt>
              <dd className="font-display text-3xl font-semibold"><Counter to={productCount} /></dd>
            </div>
            <div>
              <dt className="kicker">Worlds</dt>
              <dd className="font-display text-3xl font-semibold"><Counter to={categoryCount} /></dd>
            </div>
            <div>
              <dt className="kicker">Real charges</dt>
              <dd className="font-display text-3xl font-semibold text-mint">0</dd>
            </div>
          </dl>
          <div className="hidden sm:block">
            <ScrollIndicator
              label={t("home.scroll")}
              onClick={() => {
                reportXp("stickman_discover", "scroll-slide");
                const l = getLenis();
                if (l) l.scrollTo(window.innerHeight * 0.9);
                else window.scrollBy({ top: window.innerHeight * 0.9, behavior: "smooth" });
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/** WebGL-free hero art: the same composition drawn in SVG (also shown while the 3D scene compiles). */
function StaticHero() {
  return (
    <svg viewBox="0 0 600 600" className="absolute right-0 top-1/2 h-[min(90vh,720px)] w-auto max-w-full -translate-y-1/2 opacity-90" aria-hidden>
      <ellipse cx="300" cy="320" rx="250" ry="90" fill="none" stroke="var(--line-strong)" strokeDasharray="3 8" transform="rotate(-8 300 320)" />
      <path d="M240 210 Q240 150 300 150 Q360 150 360 210" fill="none" stroke="var(--text)" strokeWidth="8" strokeLinecap="round" />
      <rect x="205" y="205" width="190" height="220" rx="16" fill="var(--violet)" opacity="0.92" />
      <rect x="250" y="300" width="100" height="24" rx="4" fill="var(--mint)" />
      <rect x="70" y="270" width="60" height="48" rx="6" fill="#D6A26B" />
      <circle cx="520" cy="300" r="28" fill="var(--text)" opacity="0.85" />
      <path d="M465 410 l26 -26 l26 26 l-26 26z" fill="var(--mint)" opacity="0.85" />
      <rect x="110" y="410" width="44" height="60" rx="6" fill="var(--blue)" opacity="0.8" />
      <ellipse cx="300" cy="470" rx="140" ry="12" fill="#000" opacity="0.25" />
    </svg>
  );
}
