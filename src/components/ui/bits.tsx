"use client";
import { Star } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useMoney } from "@/components/providers/app-context";

export function Rating({ value, count, size = 13 }: { value: number; count?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-ink-2" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      <Star className="fill-mint text-mint" style={{ width: size, height: size }} aria-hidden />
      <span className="text-[12px] font-semibold tabular-nums text-ink">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-[12px] tabular-nums">({count})</span>}
    </span>
  );
}

export function Price({ final, original, discount, size = "md" }: { final: string; original?: string; discount?: number; size?: "sm" | "md" | "lg" }) {
  const money = useMoney();
  const showOriginal = original && discount && discount >= 1;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={cn("font-display font-semibold tabular-nums text-ink", size === "lg" ? "text-4xl" : size === "md" ? "text-lg" : "text-[15px]")}>{money(final)}</span>
      {showOriginal && <s className="text-[12px] tabular-nums text-ink-2">{money(original)}</s>}
    </span>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "mint" | "violet" | "blue" | "danger" | "warn"; className?: string }) {
  const tones = {
    neutral: "bg-surface-2 text-ink-2",
    mint: "bg-mint text-on-accent",
    violet: "bg-violet text-white",
    blue: "bg-blue/15 text-blue",
    danger: "bg-danger/15 text-danger",
    warn: "bg-warn/15 text-warn",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider", tones[tone], className)}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-2xl", className)} aria-hidden />;
}

/** Counts up when scrolled into view. */
export function Counter({ to, duration = 1200, format = (n: number) => Math.round(n).toLocaleString() }: { to: number; duration?: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min((now - start) / duration, 1);
        setN(to * (1 - Math.pow(1 - p, 4)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);
  return <span ref={ref} className="tabular-nums">{format(n)}</span>;
}

export function SectionHead({ kicker, title, action, className }: { kicker: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div>
        <p className="kicker mb-3">{kicker}</p>
        <h2 className="font-display text-[clamp(2rem,4.6vw,3.6rem)] font-semibold leading-[0.95]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
  id,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  id: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-2">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-ink-2">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputCls =
  "h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[15px] text-ink placeholder:text-ink-2/60 outline-none transition focus:border-violet focus:ring-4 focus:ring-violet/15 aria-[invalid=true]:border-danger";
