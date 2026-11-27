"use client";
import { forwardRef, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { Check, Loader2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "ghost" | "outline" | "mint" | "danger" | "quiet";
type Size = "sm" | "md" | "lg";
export type ButtonState = "idle" | "loading" | "success" | "error";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-bg hover:bg-ink/90",
  mint: "bg-mint text-on-accent",
  ghost: "bg-transparent text-ink hover:bg-surface-2",
  outline: "bg-transparent text-ink",
  danger: "bg-danger text-white",
  quiet: "bg-surface text-ink hover:bg-surface-2 border border-line",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-14 px-7 text-[15px] gap-2.5",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  state?: ButtonState;
  icon?: ReactNode;
  magnetic?: boolean;
  href?: string;
  /** Marks the element for the Living Stickmen proximity engine. */
  stickman?: "cart" | "checkout" | "wishlist" | "discount";
}

/**
 * The NEXORA button: magnetic pull, traced outline on hover, sliding icon swap,
 * and explicit idle / hover / pressed / loading / success / disabled / error states.
 */
export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "primary", size = "md", state = "idle", icon, magnetic = true, href, stickman, className, children, disabled, ...rest },
  ref,
) {
  const wrap = useRef<HTMLSpanElement>(null);
  const onMove = (e: React.PointerEvent) => {
    if (!magnetic || e.pointerType !== "mouse" || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) * 0.22;
    const y = (e.clientY - r.top - r.height / 2) * 0.3;
    wrap.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  const reset = () => {
    if (wrap.current) wrap.current.style.transform = "";
  };

  const busy = state === "loading";
  const content = (
    <>
      {variant === "outline" && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <rect width="100%" height="100%" rx="27" strokeWidth={2} className="fill-none stroke-line-strong" />
          <rect
            width="100%" height="100%" rx="27" strokeWidth={3} pathLength={100}
            className="fill-none stroke-mint [stroke-dasharray:100] [stroke-dashoffset:100] transition-[stroke-dashoffset] duration-700 ease-[var(--ease-out-expo)] group-hover:[stroke-dashoffset:0]"
          />
        </svg>
      )}
      <span className={cn("relative z-10 flex items-center", sizes[size].split(" ").find((c) => c.startsWith("gap")), busy && "opacity-0")}>
        {children}
        {icon && (
          <span className="relative inline-flex h-4 w-4 overflow-hidden" aria-hidden>
            <span className="absolute inset-0 flex items-center justify-center transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:translate-x-[130%]">{icon}</span>
            <span className="absolute inset-0 flex -translate-x-[130%] items-center justify-center transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:translate-x-0">{icon}</span>
          </span>
        )}
      </span>
      {busy && (
        <span className="absolute inset-0 z-10 flex items-center justify-center" aria-hidden>
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
      )}
      {state === "success" && (
        <span className="absolute inset-0 z-20 flex items-center justify-center rounded-[inherit] bg-mint text-on-accent rise" aria-hidden>
          <Check className="h-4 w-4" strokeWidth={3} />
        </span>
      )}
      {state === "error" && (
        <span className="absolute inset-0 z-20 flex items-center justify-center rounded-[inherit] bg-danger text-white rise" aria-hidden>
          <AlertTriangle className="h-4 w-4" />
        </span>
      )}
    </>
  );

  const cls = cn(
    "group relative inline-flex select-none items-center justify-center overflow-hidden whitespace-nowrap font-semibold tracking-tight",
    "rounded-full transition-[background,color,transform,opacity] duration-300 active:scale-[0.96]",
    "disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100",
    variants[variant],
    sizes[size],
    className,
  );

  return (
    <span
      ref={wrap}
      className={cn("inline-flex transition-transform duration-500 ease-[var(--ease-out-expo)] will-change-transform", className?.includes("w-full") && "w-full")}
      onPointerMove={onMove}
      onPointerLeave={reset}
    >
      {href ? (
        <Link href={href} className={cls} data-stickman={stickman} data-btn>
          {content}
        </Link>
      ) : (
        <button
          ref={ref}
          className={cls}
          disabled={disabled || busy}
          aria-busy={busy || undefined}
          data-state={state}
          data-stickman={stickman}
          data-btn
          {...rest}
        >
          {content}
        </button>
      )}
    </span>
  );
});

export function IconButton({
  label,
  className,
  children,
  active,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition-all duration-300 hover:border-line-strong hover:bg-surface-2 active:scale-90",
        active && "border-mint/50 bg-mint/10 text-mint",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
