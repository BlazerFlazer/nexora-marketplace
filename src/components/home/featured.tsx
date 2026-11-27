"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/shop/safe-image";

/**
 * Editorial split-screen: a pinned typographic column on the left, large product photography
 * scrolling on the right with depth parallax. Text lines reveal as the section enters.
 */
export function FeaturedCollection({ title, copy, products, collectionHref }: { title: string; copy: string; products: ProductCardData[]; collectionHref: string }) {
  const { money, reducedMotion } = useApp();
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (reducedMotion || !root.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from("[data-reveal]", {
        yPercent: 110,
        duration: 1.1,
        ease: "expo.out",
        stagger: 0.08,
        scrollTrigger: { trigger: root.current, start: "top 70%" },
      });
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
        const depth = Number(el.dataset.parallax);
        gsap.fromTo(el, { yPercent: depth * 18 }, { yPercent: -depth * 18, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      });
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        ScrollTrigger.create({ trigger: root.current, start: "top top+=96", end: "bottom bottom", pin: "[data-pin]", pinSpacing: false });
      });
    }, root);
    return () => ctx.revert();
  }, [reducedMotion]);

  const lines = title.split(" ");

  return (
    <section ref={root} className="relative mx-auto grid max-w-[1440px] gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:py-28">
      <div data-pin className="self-start">
        <p className="kicker mb-5">Featured collection</p>
        <h2 className="font-display text-[clamp(3rem,8vw,7.5rem)] font-bold leading-[0.85] tracking-[-0.05em]">
          {lines.map((l, i) => (
            <span key={i} className="block overflow-hidden">
              <span data-reveal className="block">
                {i % 2 === 1 ? <em className="font-light not-italic text-ink-2">{l}</em> : l}
              </span>
            </span>
          ))}
        </h2>
        <p className="mt-6 max-w-sm text-[16px] leading-relaxed text-ink-2">{copy}</p>
        <div className="mt-8">
          <Button href={collectionHref} variant="outline" icon={<ArrowRight className="h-4 w-4" />}>
            Enter the collection
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {products.slice(0, 5).map((p, i) => (
          <Link
            key={p.id}
            href={`/product/${p.slug}`}
            className={`group relative overflow-hidden rounded-[30px] border border-line bg-surface ${i === 0 ? "col-span-2 aspect-[16/10]" : i % 3 === 1 ? "aspect-[3/4.2]" : "mt-14 aspect-[3/4]"}`}
          >
            <div data-parallax={i === 0 ? 0.6 : i % 2 ? 1 : 0.4} className="absolute inset-[-8%]">
              <SafeImage src={p.thumbnail} alt={p.title} fill sizes="(max-width:1024px) 50vw, 30vw" className="object-contain p-[12%] transition-transform duration-1000 ease-[var(--ease-out-expo)] group-hover:scale-110" />
            </div>
            <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 rounded-2xl bg-bg/75 p-3 backdrop-blur-md">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold">{p.title}</p>
                <p className="text-[11px] uppercase tracking-wider text-ink-2">{p.brand ?? p.category}</p>
              </div>
              <span className="shrink-0 font-display text-[15px] font-semibold tabular-nums">{money(p.finalPrice)}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
