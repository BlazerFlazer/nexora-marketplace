"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/hooks/use-shop";
import { cn } from "@/lib/utils";

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[28px] font-semibold tracking-[-0.03em]">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-[13px] text-ink-2">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn("rounded-2xl border border-line bg-bg-2 p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-ink-2">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export const aInput = "h-10 w-full rounded-lg border border-line bg-surface px-3 text-[13.5px] text-ink outline-none transition focus:border-blue focus:ring-2 focus:ring-blue/20";
export const aBtn = "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold transition active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100";
export const aPrimary = `${aBtn} bg-blue text-white hover:bg-blue/90`;
export const aGhost = `${aBtn} border border-line hover:bg-surface`;
export const aDanger = `${aBtn} border border-danger/40 text-danger hover:bg-danger/10`;

export function ALabel({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-semibold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-2">{hint}</span>}
    </label>
  );
}

export function AToggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="flex items-center gap-2.5 text-[13px] font-semibold">
      <span className={cn("relative h-5 w-9 rounded-full transition-colors", checked ? "bg-blue" : "bg-surface-2")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

/** Runs an admin API call with toast feedback and refreshes server components on success. */
export function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async <T,>(url: string, init: RequestInit & { json?: unknown }, success?: string): Promise<T | null> => {
    setBusy(true);
    try {
      const r = await api<T>(url, init);
      if (success) toast.success(success);
      router.refresh();
      return r;
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Request failed");
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "blue" | "mint" | "warn" | "danger" | "violet" }) {
  const t = { neutral: "bg-surface-2 text-ink-2", blue: "bg-blue/15 text-blue", mint: "bg-mint/15 text-mint", warn: "bg-warn/15 text-warn", danger: "bg-danger/15 text-danger", violet: "bg-violet/15 text-violet" }[tone];
  return <span className={cn("inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide", t)}>{children}</span>;
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "mint" | "blue" | "violet" | "warn" }) {
  return (
    <div className="rounded-2xl border border-line bg-bg-2 p-4">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-ink-2">{label}</p>
      <p className={cn("mt-2 font-display text-[26px] font-semibold tabular-nums leading-none", tone === "mint" && "text-mint", tone === "blue" && "text-blue", tone === "violet" && "text-violet", tone === "warn" && "text-warn")}>{value}</p>
      {sub && <p className="mt-1.5 text-[11.5px] text-ink-2">{sub}</p>}
    </div>
  );
}

export const usd = (n: number | string) => `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
