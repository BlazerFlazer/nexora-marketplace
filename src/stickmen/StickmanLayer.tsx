"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { StickmanEngine, type EngineSettings } from "./engine";
import { bus } from "@/store/bus";
import { useApp } from "@/components/providers/app-context";
import { reportXp } from "@/hooks/use-shop";

/**
 * Mounts the Living Stickmen canvas over the storefront. The canvas is pointer-events:none,
 * so figures never intercept clicks, forms, navigation or payment buttons.
 */
export function StickmanLayer() {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StickmanEngine | null>(null);
  const { stickmen, prefs, reducedMotion } = useApp();
  const pathname = usePathname();
  const enabled = stickmen.enabled && prefs.stickmen && !reducedMotion;

  useEffect(() => {
    if (!enabled || !ref.current) return;
    const isTouch = window.matchMedia("(hover: none)").matches;
    const e = new StickmanEngine(ref.current, stickmen as EngineSettings, {
      onDiscover: (r) => reportXp("stickman_discover", r),
      onCartDrop: () => bus.emit("cart:pulse"),
    }, { isTouch });
    engine.current = e;
    e.start();

    const offs = [
      bus.on("cart:add", ({ from }) => e.cart(from)),
      bus.on("wishlist:add", ({ from }) => e.wishlist(from)),
      bus.on("checkout:success", () => e.celebrate(document.querySelector("[data-stickman-stage]")?.getBoundingClientRect() ?? null)),
      bus.on("theme:night", ({ rect }) => e.nightLamp(rect)),
      bus.on("search:focus", ({ rect }) => {
        let active = true;
        const off = bus.on("search:blur", () => {
          active = false;
          off();
        });
        e.search(rect, () => active);
      }),
    ];

    // Discount tags: deliver once per element per page when it scrolls into view.
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting && !seen.has(en.target)) {
            seen.add(en.target);
            setTimeout(() => e.discount(en.target), 400);
          }
        }
      },
      { threshold: 0.8 },
    );
    const scan = () => document.querySelectorAll('[data-stickman="discount"]').forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(document.body, { childList: true, subtree: true });

    const themeObs = new MutationObserver(() => e.resolveColor());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      offs.forEach((o) => o());
      io.disconnect();
      mo.disconnect();
      themeObs.disconnect();
      e.destroy();
      engine.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  useEffect(() => {
    engine.current?.update(stickmen as EngineSettings);
  }, [stickmen]);

  useEffect(() => {
    engine.current?.resize();
  }, [pathname]);

  if (!enabled) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[70]" data-testid="stickman-layer" />;
}
