"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Accessible modal: focus trap, Escape to close, scroll lock, focus restore.
 * `variant="sheet"` becomes a bottom sheet on mobile and a side drawer on desktop.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  variant = "center",
  className,
  hideTitle,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  variant?: "center" | "sheet" | "drawer";
  className?: string;
  hideTitle?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      const first = panel.current?.querySelector<HTMLElement>("[data-autofocus], input, button, a[href]");
      (first ?? panel.current)?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0]!, last = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      restore.current?.focus?.();
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  const motionProps =
    variant === "center"
      ? { initial: { opacity: 0, y: 24, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 16, scale: 0.98 } }
      : variant === "drawer"
        ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
        : { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]">
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            data-lenis-prevent
            {...motionProps}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
            className={cn(
              "absolute flex flex-col bg-bg-2 text-ink shadow-[var(--shadow)] outline-none",
              variant === "center" && "left-1/2 top-1/2 max-h-[90dvh] w-[min(960px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-3xl border border-line",
              variant === "drawer" && "inset-y-0 right-0 w-full max-w-[440px] border-l border-line max-sm:inset-x-0 max-sm:top-auto max-sm:h-[88dvh] max-sm:max-w-none max-sm:rounded-t-3xl max-sm:border-t",
              variant === "sheet" && "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl border-t border-line",
              className,
            )}
          >
            {variant !== "center" && <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong sm:hidden" aria-hidden />}
            <div className={cn("flex items-center justify-between gap-4 px-5 pt-4", hideTitle && "absolute right-0 top-0 z-10")}>
              {!hideTitle && <h2 className="font-display text-lg font-semibold">{title}</h2>}
              <button onClick={onClose} aria-label="Close" className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-bg-2 hover:bg-surface-2">
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
