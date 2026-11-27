"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { ProductCard } from "@/components/shop/product-card";
import { SectionHead } from "@/components/ui/bits";

export function DealsSection({ items }: { items: ProductCardData[] }) {
  const { t } = useApp();
  if (!items.length) return null;
  const [lead, ...rest] = items;
  return (
    <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:py-28">
      <SectionHead
        kicker={t("home.dealsKicker")}
        title={t("home.deals")}
        action={
          <Link href="/deals" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
            {t("common.viewAll")} <ArrowUpRight className="h-4 w-4" />
          </Link>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.1fr_2fr]">
        {lead && (
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[32px] bg-mint p-8 text-on-accent">
            <p className="kicker !text-on-accent/70">Biggest drop this sync</p>
            <p className="font-display text-[clamp(5rem,12vw,9rem)] font-bold leading-[0.8] tracking-[-0.06em]" data-stickman="discount">
              −{Math.round(lead.discountPercent)}%
            </p>
            <div>
              <p className="font-display text-2xl font-semibold leading-tight">{lead.title}</p>
              <Link href={`/product/${lead.slug}`} className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-on-accent px-4 py-2 text-sm font-bold text-mint">
                See the deal <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {rest.slice(0, 6).map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
