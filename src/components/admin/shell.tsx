"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Activity, BarChart3, Boxes, Tags, Award, Users, ShoppingCart, Percent, Palette, LayoutTemplate, PersonStanding, PlugZap, Trophy, ScrollText,
  Settings, LogOut, Menu, X, ExternalLink, ShieldCheck, Send, HeartPulse,
} from "lucide-react";
import type { Permission, RoleKey } from "@/lib/auth/permissions";
import { api } from "@/hooks/use-shop";
import { cn } from "@/lib/utils";

interface AdminInfo { name: string; email: string; role: RoleKey; roleLabel: string; permissions: Permission[] }

const NAV: { group: string; items: { href: string; label: string; icon: typeof Activity; perm: Permission }[] }[] = [
  { group: "Overview", items: [
    { href: "/admin", label: "Dashboard", icon: Activity, perm: "analytics.view" },
    { href: "/admin/analytics", label: "Analytics", icon: BarChart3, perm: "analytics.view" },
  ] },
  { group: "Commerce", items: [
    { href: "/admin/products", label: "Products", icon: Boxes, perm: "catalog.manage" },
    { href: "/admin/categories", label: "Categories", icon: Tags, perm: "catalog.manage" },
    { href: "/admin/brands", label: "Brands", icon: Award, perm: "catalog.manage" },
    { href: "/admin/orders", label: "Orders", icon: ShoppingCart, perm: "orders.view" },
    { href: "/admin/promotions", label: "Promotions", icon: Percent, perm: "promotions.manage" },
  ] },
  { group: "People", items: [
    { href: "/admin/users", label: "Users", icon: Users, perm: "users.view" },
    { href: "/admin/achievements", label: "Achievements", icon: Trophy, perm: "users.manage" },
  ] },
  { group: "Experience", items: [
    { href: "/admin/homepage", label: "Homepage", icon: LayoutTemplate, perm: "content.manage" },
    { href: "/admin/appearance", label: "Appearance", icon: Palette, perm: "content.manage" },
    { href: "/admin/stickmen", label: "Living World", icon: PersonStanding, perm: "content.manage" },
    { href: "/admin/telegram", label: "Telegram", icon: Send, perm: "analytics.view" },
  ] },
  { group: "System", items: [
    { href: "/admin/integrations", label: "Integrations", icon: PlugZap, perm: "integrations.manage" },
    { href: "/admin/health", label: "Health", icon: HeartPulse, perm: "integrations.manage" },
    { href: "/admin/logs", label: "Audit log", icon: ScrollText, perm: "logs.view" },
    { href: "/admin/settings", label: "Settings", icon: Settings, perm: "analytics.view" },
  ] },
];

function Denied() {
  const sp = useSearchParams();
  const denied = sp.get("denied");
  useEffect(() => {
    if (denied) toast.error(`Your role lacks “${denied}”.`);
  }, [denied]);
  return null;
}

export function AdminShell({ admin, children }: { admin: AdminInfo; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const signOut = async () => {
    await api("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const nav = (
    <nav aria-label="Admin" className="space-y-4">
      {NAV.map((g) => {
        const items = g.items.filter((i) => admin.permissions.includes(i.perm));
        if (!items.length) return null;
        return (
          <div key={g.group}>
            <p className="mb-2 px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-2/70">{g.group}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
                return (
                  <li key={i.href}>
                    <Link href={i.href} aria-current={active ? "page" : undefined} className={cn("relative flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors", active ? "text-ink" : "text-ink-2 hover:text-ink")}>
                      {active && <motion.span layoutId="admin-nav" className="absolute inset-0 -z-10 rounded-lg border border-blue/30 bg-blue/10" transition={{ type: "spring", damping: 32, stiffness: 400 }} />}
                      <i.icon className={cn("h-4 w-4", active && "text-blue")} /> {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-bg font-sans" data-admin>
      <Suspense><Denied /></Suspense>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-bg-2 px-3 py-5 lg:flex">
        <Brand />
        <div className="mt-8 flex-1 overflow-y-auto no-scrollbar">{nav}</div>
        <Profile admin={admin} onSignOut={signOut} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur lg:ml-60 lg:px-8">
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-surface lg:hidden" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
        <span className="lg:hidden"><Brand /></span>
        <span className="ml-auto hidden items-center gap-1.5 rounded-full bg-mint/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-mint sm:inline-flex">
          <ShieldCheck className="h-3 w-3" /> Demo mode enforced
        </span>
        <Link href="/" target="_blank" className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-ink-2 hover:bg-surface hover:text-ink sm:ml-0">
          View store <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} className="absolute inset-y-0 left-0 flex w-72 flex-col bg-bg-2 px-3 py-5">
            <div className="flex items-center justify-between"><Brand /><button onClick={() => setOpen(false)} aria-label="Close navigation" className="rounded-lg p-2 hover:bg-surface"><X className="h-5 w-5" /></button></div>
            <div className="mt-8 flex-1 overflow-y-auto">{nav}</div>
            <Profile admin={admin} onSignOut={signOut} />
          </motion.aside>
        </div>
      )}

      <main className="px-4 py-6 lg:ml-60 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2 px-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue font-display text-sm font-bold text-white">NX</span>
      <span className="leading-none">
        <span className="block font-display text-[15px] font-bold tracking-tight">NEXORA</span>
        <span className="block font-mono text-[9px] uppercase tracking-[0.25em] text-ink-2">Control</span>
      </span>
    </Link>
  );
}

function Profile({ admin, onSignOut }: { admin: AdminInfo; onSignOut: () => void }) {
  return (
    <div className="mt-4 rounded-xl border border-line bg-surface p-3">
      <p className="truncate text-[13px] font-semibold">{admin.name}</p>
      <p className="truncate text-[11px] text-ink-2">{admin.email}</p>
      <p className="mt-1 inline-flex rounded-md bg-blue/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-blue">{admin.roleLabel}</p>
      <button onClick={onSignOut} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-line py-1.5 text-[12px] font-semibold text-ink-2 hover:border-danger/50 hover:text-danger">
        <LogOut className="h-3.5 w-3.5" /> Sign out
      </button>
    </div>
  );
}
