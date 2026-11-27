"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Home, LayoutGrid, Search, Heart, User } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { useUi } from "@/store/local";
import { cn } from "@/lib/utils";

/** Mobile bottom navigation. Also serves as the "ground" the stickmen stand on (data-stickman-ground). */
export function MobileNav() {
  const { t, user } = useApp();
  const pathname = usePathname();
  const setSearchOpen = useUi((s) => s.setSearchOpen);
  const items = [
    { href: "/", label: t("nav.home"), icon: Home, match: (p: string) => p === "/" },
    { href: "/marketplace", label: t("nav.marketplace"), icon: LayoutGrid, match: (p: string) => p.startsWith("/marketplace") || p.startsWith("/categor") },
    { href: "#search", label: t("nav.search"), icon: Search, match: () => false },
    { href: "/wishlist", label: t("nav.wishlist"), icon: Heart, match: (p: string) => p.startsWith("/wishlist") },
    { href: user ? "/account" : "/login", label: t("nav.account"), icon: User, match: (p: string) => p.startsWith("/account") || p === "/login" },
  ];
  return (
    <nav
      aria-label="Mobile"
      data-stickman-ground
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {items.map((it) => {
          const active = it.match(pathname);
          const inner = (
            <span className={cn("relative flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-semibold", active ? "text-ink" : "text-ink-2")}>
              {active && <motion.span layoutId="mnav" className="absolute top-0 h-0.5 w-8 rounded-full bg-mint" />}
              <it.icon className="h-5 w-5" aria-hidden />
              {it.label}
            </span>
          );
          return (
            <li key={it.label}>
              {it.href === "#search" ? (
                <button className="h-full w-full" onClick={() => setSearchOpen(true)}>
                  {inner}
                </button>
              ) : (
                <Link href={it.href} className="block h-full" aria-current={active ? "page" : undefined}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
