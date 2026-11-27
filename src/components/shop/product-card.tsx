"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useRef, useState } from "react";
import { Heart, Plus, Eye, Scale, Check } from "lucide-react";
import { toast } from "sonner";
import type { ProductCardData } from "@/server/catalog";
import { useApp } from "@/components/providers/app-context";
import { useAddToCart, useWishlist } from "@/hooks/use-shop";
import { useCompare, useUi } from "@/store/local";
import { Price, Rating } from "@/components/ui/bits";
import { cn } from "@/lib/utils";
import { SafeImage } from "./safe-image";

export function ProductCard({
  p,
  variant = "grid",
  priority,
  className,
}: {
  p: ProductCardData;
  variant?: "grid" | "list" | "rail";
  priority?: boolean;
  className?: string;
}) {
  const { t, reducedMotion } = useApp();
  const router = useRouter();
  const card = useRef<HTMLElement>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const add = useAddToCart();
  const wl = useWishlist();
  const compare = useCompare();
  const setQuickView = useUi((s) => s.setQuickView);
  const [added, setAdded] = useState(false);
  const inCompare = compare.ids.includes(p.id);
  const saved = wl.has(p.id);
  const out = p.stock <= 0;

  const tilt = (e: React.PointerEvent) => {
    if (reducedMotion || e.pointerType !== "mouse" || variant === "list" || !card.current) return;
    const r = card.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.current.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`;
  };
  const untilt = () => {
    if (card.current) card.current.style.transform = "";
  };

  const onAdd = async () => {
    try {
      await add.add({ id: p.id, title: p.title, thumbnail: p.thumbnail }, 1, addBtn.current);
      setAdded(true);
      setTimeout(() => setAdded(false), 1400);
    } catch {}
  };
  const onCompare = () => {
    const r = compare.toggle(p.id);
    if (r === "full") toast.error("You can compare up to 4 products");
    else toast(r === "added" ? `Added to compare (${compare.ids.length + 1}/4)` : "Removed from compare", { action: { label: t("nav.compare"), onClick: () => router.push("/compare") } });
  };

  const list = variant === "list";

  return (
    <article
      ref={card}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      className={cn(
        "group/card relative flex rounded-[26px] border border-line bg-surface transition-[transform,border-color,box-shadow] duration-500 ease-[var(--ease-out-expo)] will-change-transform hover:border-line-strong hover:shadow-[var(--shadow)]",
        list ? "flex-row gap-4 p-3" : "flex-col p-2.5",
        variant === "rail" && "w-[260px] shrink-0 sm:w-[290px]",
        className,
      )}
    >
      <div className={cn("relative overflow-hidden rounded-[20px] bg-surface-2", list ? "h-36 w-36 shrink-0 sm:h-44 sm:w-44" : "aspect-[4/4.3]")}>
        <Link href={`/product/${p.slug}`} aria-label={p.title} className="absolute inset-0" draggable={false}>
          <SafeImage
            src={p.thumbnail}
            alt={p.title}
            fill
            sizes={list ? "176px" : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"}
            priority={priority}
            className={cn("object-contain p-5 transition-all duration-700 ease-[var(--ease-out-expo)]", p.hoverImage ? "group-hover/card:scale-105 group-hover/card:opacity-0" : "group-hover/card:scale-[1.07]")}
          />
          {p.hoverImage && (
            <Image
              src={p.hoverImage}
              alt=""
              fill
              sizes="300px"
              className="scale-95 object-contain p-5 opacity-0 transition-all duration-700 ease-[var(--ease-out-expo)] group-hover/card:scale-100 group-hover/card:opacity-100"
            />
          )}
        </Link>
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {p.discountPercent >= 1 && (
            <span data-stickman={p.discountPercent >= 15 ? "discount" : undefined} className="rounded-full bg-mint px-2 py-0.5 text-[11px] font-extrabold text-on-accent">
              −{Math.round(p.discountPercent)}%
            </span>
          )}
          {out && <span className="rounded-full bg-bg/80 px-2 py-0.5 text-[11px] font-bold text-ink-2">{t("product.outOfStock")}</span>}
        </div>
        <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5">
          <button
            onClick={(e) => wl.toggle.mutate({ productId: p.id, el: e.currentTarget })}
            aria-label={t("product.wishlist")}
            aria-pressed={saved}
            data-stickman="wishlist"
            className={cn("flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition active:scale-75", saved ? "border-violet bg-violet text-white" : "border-line bg-bg/70 text-ink hover:bg-bg")}
          >
            <Heart className={cn("h-4 w-4 transition-transform", saved && "scale-110 fill-current")} />
          </button>
          <button
            onClick={onCompare}
            aria-label={t("product.compare")}
            aria-pressed={inCompare}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition active:scale-75 sm:opacity-0 sm:group-hover/card:opacity-100 focus-visible:opacity-100",
              inCompare ? "border-blue bg-blue text-white sm:opacity-100" : "border-line bg-bg/70 text-ink hover:bg-bg",
            )}
          >
            <Scale className="h-4 w-4" />
          </button>
        </div>
        {!list && (
          <button
            onClick={() => setQuickView(p.slug)}
            className="absolute inset-x-2.5 bottom-2.5 hidden translate-y-3 items-center justify-center gap-2 rounded-full bg-bg/85 py-2 text-[12px] font-bold opacity-0 backdrop-blur transition-all duration-500 ease-[var(--ease-out-expo)] group-hover/card:translate-y-0 group-hover/card:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 sm:flex"
          >
            <Eye className="h-3.5 w-3.5" /> {t("product.quickView")}
          </button>
        )}
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col", list ? "py-1 pr-2" : "px-2 pb-2 pt-3.5")}>
        <div className="flex items-center justify-between gap-2 text-[11.5px] text-ink-2">
          <span className="truncate font-semibold uppercase tracking-wider">{p.brand ?? p.category}</span>
          <Rating value={p.rating} count={variant === "list" ? p.reviewCount : undefined} />
        </div>
        <Link href={`/product/${p.slug}`} className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug hover:text-mint">
          {p.title}
        </Link>
        {list && <p className="mt-2 line-clamp-2 text-[13px] text-ink-2">{p.category}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <Price final={p.finalPrice} original={p.price} discount={p.discountPercent} size="sm" />
          <button
            ref={addBtn}
            onClick={onAdd}
            disabled={out || add.isPending}
            data-stickman="cart"
            aria-label={`${t("product.addToCart")}: ${p.title}`}
            className={cn(
              "relative flex h-10 shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-3.5 text-[12.5px] font-bold transition-all duration-300 active:scale-90 disabled:opacity-40",
              added ? "bg-mint text-on-accent" : "bg-ink text-bg hover:pr-4",
            )}
          >
            {added ? <Check className="h-4 w-4" strokeWidth={3} /> : <Plus className="h-4 w-4 transition-transform duration-300 group-hover/card:rotate-90" strokeWidth={2.6} />}
            <span className={cn(list ? "inline" : "hidden sm:inline")}>{added ? t("product.added") : t("product.addToCart")}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton({ variant = "grid" }: { variant?: "grid" | "list" }) {
  return variant === "list" ? (
    <div className="flex gap-4 rounded-[26px] border border-line p-3">
      <div className="skeleton h-36 w-36 rounded-[20px]" />
      <div className="flex-1 space-y-3 py-2">
        <div className="skeleton h-3 w-24 rounded" />
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-4 w-1/3 rounded" />
      </div>
    </div>
  ) : (
    <div className="rounded-[26px] border border-line p-2.5">
      <div className="skeleton aspect-[4/4.3] rounded-[20px]" />
      <div className="space-y-2.5 px-2 pb-2 pt-4">
        <div className="skeleton h-3 w-20 rounded" />
        <div className="skeleton h-4 w-4/5 rounded" />
        <div className="skeleton h-9 w-full rounded-full" />
      </div>
    </div>
  );
}
