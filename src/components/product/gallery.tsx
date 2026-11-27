"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Expand, Box, Image as ImageIcon } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { SafeImage } from "@/components/shop/safe-image";
import { hasWebGL, noopSubscribe } from "@/components/three/webgl";
import { ViewerBoundary } from "@/components/three/viewer-boundary";
import { useApp } from "@/components/providers/app-context";
import { cn } from "@/lib/utils";

const ProductViewer = dynamic(() => import("@/components/three/product-viewer"), {
  ssr: false,
  loading: () => <div className="skeleton aspect-square rounded-[28px]" />,
});

export function Gallery({ images, title, modelUrl, authentic }: { images: string[]; title: string; modelUrl?: string | null; authentic?: boolean }) {
  const { t } = useApp();
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<"photo" | "3d">("photo");
  const [full, setFull] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const list = images.length ? images : [""];

  const webgl = useSyncExternalStore(noopSubscribe, hasWebGL, () => false);

  const go = useCallback((d: number) => setIdx((i) => (i + d + list.length) % list.length), [list.length]);

  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [full, go]);

  // Mobile: swipeable strip keeps idx in sync with scroll position.
  const onStripScroll = () => {
    const el = strip.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== idx) setIdx(i);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1.5 self-start rounded-full border border-line p-1" role="tablist" aria-label="Presentation">
        <button role="tab" aria-selected={mode === "photo"} onClick={() => setMode("photo")} className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold", mode === "photo" ? "bg-ink text-bg" : "text-ink-2")}>
          <ImageIcon className="h-3.5 w-3.5" /> {t("product.gallery")}
        </button>
        {webgl && (
          <button role="tab" aria-selected={mode === "3d"} onClick={() => setMode("3d")} className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold", mode === "3d" ? "bg-ink text-bg" : "text-ink-2")}>
            <Box className="h-3.5 w-3.5" /> 3D
          </button>
        )}
      </div>

      {mode === "3d" ? (
        <ViewerBoundary
          fallback={
            <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-[28px] border border-line bg-surface p-8 text-center">
              <p className="font-semibold">The 3D presentation couldn&apos;t load on this device.</p>
              <button onClick={() => setMode("photo")} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg">Back to photos</button>
            </div>
          }
        >
          <ProductViewer image={list[idx] || list[0]!} modelUrl={modelUrl} authentic={authentic} title={title} />
        </ViewerBoundary>
      ) : (
        <>
          {/* Desktop: hover-zoom stage */}
          <div
            className="group relative hidden aspect-square cursor-zoom-in overflow-hidden rounded-[28px] border border-line bg-surface md:block"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setOrigin({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onPointerLeave={() => setOrigin(null)}
            onClick={() => setFull(true)}
          >
            <SafeImage
              src={list[idx]!}
              alt={`${title} — image ${idx + 1}`}
              fill
              priority
              sizes="(max-width: 1024px) 90vw, 50vw"
              className="object-contain p-10 transition-transform duration-300 ease-out"
              style={origin ? { transform: "scale(2)", transformOrigin: `${origin.x}% ${origin.y}%` } : undefined}
            />
            <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-bg/80 px-3 py-1.5 text-[11px] font-bold opacity-0 backdrop-blur transition group-hover:opacity-100">
              <Expand className="h-3.5 w-3.5" /> Hover to zoom · click for fullscreen
            </span>
          </div>
          {/* Mobile: swipe strip */}
          <div ref={strip} onScroll={onStripScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[24px] md:hidden">
            {list.map((src, i) => (
              <button key={src + i} onClick={() => setFull(true)} className="relative aspect-square w-full shrink-0 snap-center bg-surface" aria-label={`Open image ${i + 1} fullscreen`}>
                <SafeImage src={src} alt={`${title} — image ${i + 1}`} fill sizes="100vw" priority={i === 0} className="object-contain p-6" />
              </button>
            ))}
          </div>
          {list.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {list.map((src, i) => (
                <button
                  key={src + i}
                  onClick={() => {
                    setIdx(i);
                    strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });
                  }}
                  aria-label={`Show image ${i + 1}`}
                  aria-current={i === idx}
                  className={cn("relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border bg-surface transition", i === idx ? "border-mint" : "border-line opacity-70 hover:opacity-100")}
                >
                  <SafeImage src={src} alt="" fill sizes="80px" className="object-contain p-2" />
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog open={full} onClose={() => setFull(false)} title={`${title} — ${idx + 1}/${list.length}`} className="h-[92dvh] w-[min(1200px,calc(100vw-16px))] max-h-none">
        <div className="relative flex-1">
          <SafeImage src={list[idx]!} alt={`${title} — image ${idx + 1}`} fill sizes="100vw" className="object-contain p-6" />
          {list.length > 1 && (
            <>
              <button onClick={() => go(-1)} aria-label="Previous image" className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-bg/80 backdrop-blur hover:bg-surface-2">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button onClick={() => go(1)} aria-label="Next image" className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-bg/80 backdrop-blur hover:bg-surface-2">
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </Dialog>
    </div>
  );
}
