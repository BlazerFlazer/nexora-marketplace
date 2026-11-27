"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Search, ShoppingBag, User, Moon, Sun, Globe, ChevronDown, Megaphone } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { useCart } from "@/hooks/use-shop";
import { useUi } from "@/store/local";
import { bus } from "@/store/bus";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/dictionaries";
import { CURRENCIES } from "@/lib/i18n/currency";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

export function Header({ banners }: { banners: { id: string; message: string; href: string | null; tone: string }[] }) {
  const { t, prefs, setPrefs, user } = useApp();
  const pathname = usePathname();
  const cart = useCart();
  const setCartOpen = useUi((s) => s.setCartOpen);
  const setSearchOpen = useUi((s) => s.setSearchOpen);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const cartIcon = useRef<HTMLSpanElement>(null);
  const count = cart.data?.quote.itemCount ?? 0;

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      setHidden(y > 240 && y > last + 4);
      if (y < last - 4) setHidden(false);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (banners.length < 2) return;
    const id = setInterval(() => setBannerIdx((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(id);
  }, [banners.length]);

  useEffect(
    () =>
      bus.on("cart:pulse", () => {
        const el = cartIcon.current;
        if (!el) return;
        el.classList.remove("nx-pulse");
        void el.offsetWidth;
        el.classList.add("nx-pulse");
      }),
    [],
  );

  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = prefs.theme === "dark" ? "light" : "dark";
    if (next === "dark") bus.emit("theme:night", { rect: e.currentTarget.getBoundingClientRect() });
    setPrefs({ theme: next });
  };

  const nav = [
    { href: "/marketplace", label: t("nav.marketplace") },
    { href: "/categories", label: t("nav.categories") },
    { href: "/collections", label: t("nav.collections") },
    { href: "/deals", label: t("nav.deals") },
    { href: "/compare", label: t("nav.compare") },
  ];
  const banner = banners[bannerIdx];

  return (
    <>
      <div className="relative z-[51] border-b border-line bg-bg text-[12px]">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-mint/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-mint">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" /> Demo
          </span>
          <p className="hidden truncate text-ink-2 md:block">{t("demo.banner")}</p>
          <div className="relative ml-auto min-w-0 flex-1 overflow-hidden text-right md:max-w-[46%]">
            <AnimatePresence mode="wait">
              {banner && (
                <motion.div key={banner.id} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} className="truncate">
                  <Megaphone className="mr-1.5 inline h-3 w-3 text-violet" aria-hidden />
                  {banner.href ? (
                    <Link href={banner.href} className="text-ink hover:text-mint">
                      {banner.message}
                    </Link>
                  ) : (
                    <span>{banner.message}</span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <header
        className={cn(
          "sticky top-0 z-50 transition-[transform,background,border-color] duration-500 ease-[var(--ease-out-expo)]",
          hidden && "-translate-y-full",
          scrolled ? "border-b border-line bg-bg/85 backdrop-blur-xl" : "border-b border-transparent bg-bg",
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 sm:px-6 lg:h-[72px]">
          <Logo />
          <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 lg:flex">
            {nav.map((n) => {
              const active = pathname.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn("relative rounded-full px-3.5 py-2 text-[13.5px] font-semibold transition-colors", active ? "text-ink" : "text-ink-2 hover:text-ink")}
                >
                  {active && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-surface-2" transition={{ type: "spring", damping: 30, stiffness: 400 }} />}
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <button
            onClick={() => setSearchOpen(true)}
            className="ml-auto hidden h-10 min-w-[220px] items-center gap-2 rounded-full border border-line bg-surface px-4 text-left text-[13px] text-ink-2 transition hover:border-line-strong md:flex xl:min-w-[300px]"
            aria-label={t("nav.search")}
          >
            <Search className="h-4 w-4" />
            <span className="truncate">{t("search.placeholder")}</span>
            <kbd className="ml-auto rounded-md border border-line px-1.5 font-mono text-[10px]">/</kbd>
          </button>

          <div className="ml-auto flex items-center gap-1 md:ml-2">
            <PrefsMenu />
            <button
              onClick={toggleTheme}
              data-stickman-target="theme"
              aria-label={prefs.theme === "dark" ? t("settings.light") : t("settings.dark")}
              className="relative hidden h-10 w-10 items-center justify-center overflow-hidden rounded-full text-ink-2 transition hover:bg-surface-2 hover:text-ink sm:inline-flex"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={prefs.theme} initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ duration: 0.35 }}>
                  {prefs.theme === "dark" ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
                </motion.span>
              </AnimatePresence>
            </button>
            <Link href="/wishlist" data-stickman-target="wishlist" aria-label={t("nav.wishlist")} className="hidden h-10 w-10 items-center justify-center rounded-full text-ink-2 transition hover:bg-surface-2 hover:text-ink sm:inline-flex">
              <Heart className="h-[18px] w-[18px]" />
            </Link>
            <Link href={user ? "/account" : "/login"} aria-label={t("nav.account")} className="hidden h-10 items-center gap-2 rounded-full px-2.5 text-ink-2 transition hover:bg-surface-2 hover:text-ink lg:inline-flex">
              <User className="h-[18px] w-[18px]" />
              <span className="max-w-[90px] truncate text-[13px] font-semibold">{user ? user.name.split(" ")[0] : t("nav.signIn")}</span>
            </Link>
            <button
              onClick={() => setCartOpen(true)}
              data-stickman-target="cart"
              aria-label={`${t("nav.cart")} (${count})`}
              className="relative inline-flex h-10 items-center gap-2 rounded-full bg-ink pl-3 pr-3.5 text-bg transition hover:scale-[1.03] active:scale-95"
            >
              <span ref={cartIcon} className="inline-flex">
                <ShoppingBag className="h-[18px] w-[18px]" />
              </span>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={count} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} className="min-w-[1ch] text-[13px] font-bold tabular-nums" data-testid="cart-count">
                  {count}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

function PrefsMenu() {
  const { prefs, setPrefs, t } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`${t("settings.language")} / ${t("settings.currency")}`}
        className="inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-bold uppercase text-ink-2 transition hover:bg-surface-2 hover:text-ink"
      >
        <Globe className="h-4 w-4" />
        {prefs.locale} · {prefs.currency}
        <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="absolute right-0 top-12 z-50 w-60 origin-top-right rounded-2xl border border-line bg-bg-2 p-2 shadow-[var(--shadow)]"
          >
            <p className="kicker px-2 pb-1 pt-1">{t("settings.language")}</p>
            {LOCALES.map((l) => (
              <button key={l} onClick={() => setPrefs({ locale: l })} className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-surface-2", prefs.locale === l && "text-mint")}>
                {LOCALE_LABELS[l]} {prefs.locale === l && <span aria-hidden>●</span>}
              </button>
            ))}
            <p className="kicker px-2 pb-1 pt-3">{t("settings.currency")}</p>
            <div className="grid grid-cols-3 gap-1 px-1">
              {CURRENCIES.map((c) => (
                <button key={c} onClick={() => setPrefs({ currency: c })} className={cn("rounded-xl py-2 text-[13px] font-bold", prefs.currency === c ? "bg-ink text-bg" : "hover:bg-surface-2")}>
                  {c}
                </button>
              ))}
            </div>
            <p className="px-2 pt-2 text-[11px] leading-snug text-ink-2">{t("demo.rates")}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
