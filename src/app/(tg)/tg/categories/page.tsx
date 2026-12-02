import Link from "next/link";
import { createElement } from "react";
import { categoryStats } from "@/server/catalog";
import { iconFor } from "@/components/ui/icon-map";
import { SafeImage } from "@/components/shop/safe-image";

export const dynamic = "force-dynamic";

export default async function MiniAppCategories() {
  const cats = await categoryStats();
  return (
    <div>
      <h1 className="px-1 font-display text-[26px] font-bold tracking-[-0.04em]">Worlds</h1>
      <p className="px-1 text-[13px] text-ink-2">Twelve categories, counted from the live catalog.</p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {cats.map((c, i) => (
          <Link
            key={c.slug}
            href={`/tg/catalog?category=${c.slug}`}
            className={`relative isolate flex flex-col justify-between overflow-hidden rounded-[22px] border border-line bg-surface p-3.5 ${i % 5 === 0 ? "col-span-2 h-36" : "h-32"}`}
          >
            <span className="absolute inset-0 -z-10 opacity-15" style={{ background: c.accent }} />
            {c.image && (
              <span className="absolute -bottom-2 -right-2 -z-10 h-24 w-24 opacity-90">
                <SafeImage src={c.image} alt="" fill sizes="96px" className="object-contain" />
              </span>
            )}
            <span className="flex h-9 w-9 items-center justify-center rounded-xl text-on-accent" style={{ background: c.accent }}>
              {createElement(iconFor(c.icon), { className: "h-4 w-4", "aria-hidden": true })}
            </span>
            <span>
              <span className="block font-display text-[17px] font-semibold leading-tight">{c.name}</span>
              <span className="text-[11.5px] text-ink-2">{c.count ? `${c.count} products` : "Awaiting stock"}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
