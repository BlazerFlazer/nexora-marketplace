"use client";
import { useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { ProductCard } from "@/components/shop/product-card";
import { SectionHead } from "@/components/ui/bits";
import { IconButton } from "@/components/ui/button";

/** Horizontal showcase with mouse drag-to-scroll (with momentum) and native touch swipe. */
export function DragRail({ items, kicker, title }: { items: ProductCardData[]; kicker: string; title: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; v: number; lastX: number; t: number } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !rail.current) return;
    drag.current = { x: e.clientX, left: rail.current.scrollLeft, moved: false, v: 0, lastX: e.clientX, t: performance.now() };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !rail.current) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4 && !d.moved) {
      d.moved = true;
      rail.current.setPointerCapture(e.pointerId);
      rail.current.style.scrollSnapType = "none";
      rail.current.style.cursor = "grabbing";
    }
    if (d.moved) {
      rail.current.scrollLeft = d.left - dx;
      const now = performance.now();
      d.v = (e.clientX - d.lastX) / Math.max(now - d.t, 1);
      d.lastX = e.clientX;
      d.t = now;
    }
  };
  const onUp = () => {
    const d = drag.current;
    const el = rail.current;
    drag.current = null;
    if (!d || !el) return;
    el.style.cursor = "";
    if (d.moved) {
      let v = -d.v * 16;
      const glide = () => {
        if (Math.abs(v) < 0.5) {
          el.style.scrollSnapType = "";
          return;
        }
        el.scrollLeft += v;
        v *= 0.93;
        requestAnimationFrame(glide);
      };
      requestAnimationFrame(glide);
      // swallow the click that follows a drag
      const stop = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      el.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => el.removeEventListener("click", stop, { capture: true }), 50);
    }
  };
  const nudge = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="py-16 lg:py-24">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <SectionHead
          kicker={kicker}
          title={title}
          action={
            <div className="flex gap-2">
              <IconButton label="Previous" onClick={() => nudge(-1)}>
                <ArrowLeft className="h-4 w-4" />
              </IconButton>
              <IconButton label="Next" onClick={() => nudge(1)}>
                <ArrowRight className="h-4 w-4" />
              </IconButton>
            </div>
          }
        />
      </div>
      <div
        ref={rail}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className="no-scrollbar flex cursor-grab snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-6 pt-2 sm:px-6 lg:px-[max(24px,calc((100vw-1440px)/2+24px))]"
        role="region"
        aria-label={title}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") nudge(1);
          if (e.key === "ArrowLeft") nudge(-1);
        }}
      >
        {items.map((p, i) => (
          <div key={p.id} className="snap-start">
            <ProductCard p={p} variant="rail" priority={i < 2} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function TrendingSection({ items }: { items: ProductCardData[] }) {
  const { t } = useApp();
  return <DragRail items={items} kicker={t("home.trendingKicker")} title={t("home.trending")} />;
}
