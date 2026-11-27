"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { LayoutDashboard, Package, Heart, Trophy, Bell, Settings, LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useApp } from "@/components/providers/app-context";
import { api } from "@/hooks/use-shop";
import { initials, cn } from "@/lib/utils";

export function AccountNav({ name, email, level, pct }: { name: string; email: string; level: number; pct: number }) {
  const { t } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const items = [
    { href: "/account", label: t("account.overview"), icon: LayoutDashboard },
    { href: "/account/orders", label: t("account.orders"), icon: Package },
    { href: "/account/wishlist", label: t("account.wishlist"), icon: Heart },
    { href: "/account/achievements", label: t("account.achievements"), icon: Trophy },
    { href: "/account/notifications", label: t("account.notifications"), icon: Bell },
    { href: "/account/settings", label: t("account.settings"), icon: Settings },
  ];
  const signOut = async () => {
    await api("/api/auth/logout", { method: "POST" });
    qc.clear();
    router.push("/");
    router.refresh();
  };
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="mb-4 flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet font-display text-lg font-bold text-white">{initials(name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="truncate text-[12px] text-ink-2">{email}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[11px] font-bold text-mint">{t("account.level", { n: level })}</span>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-mint" style={{ width: `${pct}%` }} /></span>
          </div>
        </div>
      </div>
      <nav aria-label="Account" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
        {items.map((it) => {
          const active = it.href === "/account" ? pathname === "/account" : pathname.startsWith(it.href);
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined} className={cn("relative flex shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2.5 text-[14px] font-semibold", active ? "text-bg" : "text-ink-2 hover:text-ink")}>
              {active && <motion.span layoutId="acct-tab" className="absolute inset-0 -z-10 rounded-2xl bg-ink" transition={{ type: "spring", damping: 30, stiffness: 380 }} />}
              <it.icon className="h-4 w-4" /> {it.label}
            </Link>
          );
        })}
        <button onClick={signOut} className="flex shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2.5 text-[14px] font-semibold text-ink-2 hover:text-danger">
          <LogOut className="h-4 w-4" /> {t("nav.signOut")}
        </button>
      </nav>
    </aside>
  );
}
