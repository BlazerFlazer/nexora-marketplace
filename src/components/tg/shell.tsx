"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Home, LayoutGrid, Shapes, Heart, ShoppingBag, User, Loader2, Send, AlertTriangle } from "lucide-react";
import { useTg } from "./telegram-provider";
import { useCart } from "@/hooks/use-shop";
import { StickmanLayer } from "@/stickmen/StickmanLayer";
import { Choreography } from "@/components/motion/choreography";
import { StickLoader } from "@/stickmen/scenes";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/tg", label: "Home", icon: Home, match: (p: string) => p === "/tg" },
  { href: "/tg/catalog", label: "Catalog", icon: LayoutGrid, match: (p: string) => p.startsWith("/tg/catalog") || p.startsWith("/tg/product") },
  { href: "/tg/categories", label: "Worlds", icon: Shapes, match: (p: string) => p.startsWith("/tg/categories") },
  { href: "/tg/wishlist", label: "Saved", icon: Heart, match: (p: string) => p.startsWith("/tg/wishlist") },
  { href: "/tg/cart", label: "Cart", icon: ShoppingBag, match: (p: string) => p.startsWith("/tg/cart") || p.startsWith("/tg/checkout") },
  { href: "/tg/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/tg/profile") || p.startsWith("/tg/orders") },
];

/**
 * Mini App chrome: safe-area aware page, floating pill navigation (the stickmen's ground), a browser-mode
 * stand-in for Telegram's MainButton, and a Telegram-specific splash while sign-in completes.
 */
export function TgShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { auth, authError, inTelegram, mainAction } = useTg();
  const cart = useCart();
  const count = cart.data?.quote.itemCount ?? 0;
  const hideNav = pathname.startsWith("/tg/checkout");

  return (
    <div className="tg-root min-h-[var(--tg-vh,100dvh)] bg-bg pt-[var(--tg-safe-top,0px)] text-ink" data-tg={inTelegram ? "1" : "0"}>
      <Splash visible={auth === "pending"} />

      {auth === "browser" && (
        <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-[12.5px]">
          <Send className="h-4 w-4 shrink-0 text-blue" />
          <p className="text-ink-2">You&apos;re viewing the NEXORA Mini App in a browser. Open it from the NEXORA bot in Telegram for one-tap sign-in.</p>
        </div>
      )}
      {auth === "error" && (
        <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-warn/40 bg-warn/10 p-3 text-[12.5px]" role="alert">
          <AlertTriangle className="h-4 w-4 shrink-0 text-warn" />
          <p>Telegram sign-in didn&apos;t complete ({authError}). You can still browse; reopen the Mini App to retry.</p>
        </div>
      )}

      <main
        className={cn(
          "mx-auto w-full max-w-xl px-3 pt-3",
          hideNav ? "pb-40" : !inTelegram && mainAction ? "pb-[calc(176px+var(--tg-safe-bottom,0px))]" : "pb-[calc(112px+var(--tg-safe-bottom,0px))]",
        )}
      >
        {children}
      </main>

      {/* Browser fallback for Telegram's native MainButton */}
      {!inTelegram && mainAction && (
        <div className={cn("fixed inset-x-0 z-40 mx-auto max-w-xl px-3", hideNav ? "bottom-[calc(16px+var(--tg-safe-bottom,0px))]" : "bottom-[calc(88px+var(--tg-safe-bottom,0px))]")}>
          <button
            onClick={mainAction.onClick}
            disabled={mainAction.disabled || mainAction.loading}
            className={cn("flex h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-bold shadow-[var(--shadow)] transition active:scale-[0.98] disabled:opacity-50", mainAction.tone === "ink" ? "bg-ink text-bg" : "bg-mint text-on-accent")}
          >
            {mainAction.loading && <Loader2 className="h-4 w-4 animate-spin" />} {mainAction.text}
          </button>
        </div>
      )}

      {!hideNav && (
        <nav
          aria-label="Mini App"
          data-stickman-ground
          className="fixed inset-x-3 bottom-[calc(12px+var(--tg-safe-bottom,0px))] z-50 mx-auto max-w-[540px] rounded-[26px] border border-line-strong bg-bg-2/90 p-1.5 shadow-[var(--shadow)] backdrop-blur-xl"
        >
          <ul className="grid grid-cols-6">
            {NAV.map((n) => {
              const active = n.match(pathname);
              return (
                <li key={n.href}>
                  <Link href={n.href} aria-current={active ? "page" : undefined} className="relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10px] font-semibold">
                    {active && <motion.span layoutId="tg-nav" className="absolute inset-0 rounded-[20px] bg-ink" transition={{ type: "spring", damping: 30, stiffness: 420 }} />}
                    <span className={cn("relative", active ? "text-bg" : "text-ink-2")}>
                      <n.icon className="mx-auto h-[19px] w-[19px]" />
                      {n.label === "Cart" && count > 0 && (
                        <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-mint px-1 text-center text-[9px] font-extrabold leading-4 text-on-accent" data-testid="tg-cart-count">{count}</span>
                      )}
                    </span>
                    <span className={cn("relative", active ? "text-bg" : "text-ink-2")}>{n.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Cart target for the courier stickmen + fly-to-cart animation */}
      <span data-stickman-target="cart" className="pointer-events-none fixed bottom-[calc(40px+var(--tg-safe-bottom,0px))] right-[18%] h-2 w-2" aria-hidden />
      <span data-stickman-target="wishlist" className="pointer-events-none fixed bottom-[calc(40px+var(--tg-safe-bottom,0px))] left-[60%] h-2 w-2" aria-hidden />
      <Choreography />
      <StickmanLayer />
    </div>
  );
}

/** CSS-only fade (not rAF-driven), so a throttled Telegram webview can never leave it stuck on screen. */
function Splash({ visible }: { visible: boolean }) {
  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-bg transition-[opacity,visibility] duration-300",
        visible ? "visible opacity-100" : "pointer-events-none invisible opacity-0",
      )}
    >
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-bg">
          <svg viewBox="0 0 36 36" className="h-11 w-11" aria-hidden>
            <path d="M9 26 V10 L27 26 V10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="27" cy="10" r="2.6" className="fill-mint" />
          </svg>
        </span>
        <span className="font-display text-2xl font-bold tracking-[-0.04em]">NEXORA</span>
      </div>
      <StickLoader label="Connecting to Telegram" />
    </div>
  );
}
