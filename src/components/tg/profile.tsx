"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Package, Trophy, Link2, Bell, Globe, ExternalLink, LogIn } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-context";
import { api, ApiError } from "@/hooks/use-shop";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/dictionaries";
import { CURRENCIES } from "@/lib/i18n/currency";
import { useTg } from "./telegram-provider";
import { initials, cn } from "@/lib/utils";

interface U { name: string; email: string | null; telegramOnly: boolean; username: string | null; photoUrl: string | null; xp: number; level: number; pct: number; toNext: number; notify: boolean; botStarted: boolean }

export function TgProfile({ user, orders, achievements }: { user: U | null; orders: { id: string; number: string; total: string; status: string; date: string }[]; achievements: { have: number; total: number } }) {
  const { money, prefs, setPrefs } = useApp();
  const { haptic, inTelegram, botUsername } = useTg();
  const router = useRouter();
  const [notify, setNotify] = useState(user?.notify ?? true);
  const [linking, setLinking] = useState(false);
  const [creds, setCreds] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);

  if (!user)
    return (
      <div className="py-14 text-center">
        <p className="font-display text-2xl font-semibold">Not signed in</p>
        <p className="mx-auto mt-2 max-w-xs text-[13px] text-ink-2">{inTelegram ? "Telegram sign-in didn't complete. Close and reopen the Mini App." : "Open NEXORA from the Telegram bot to sign in with one tap, or use your web account."}</p>
        {!inTelegram && <Link href="/login?next=/tg/profile" className="mt-5 inline-flex h-11 items-center gap-2 rounded-2xl bg-ink px-5 font-bold text-bg"><LogIn className="h-4 w-4" /> Web sign-in</Link>}
      </div>
    );

  const linkWeb = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/telegram/link-web", { method: "POST", json: creds });
      haptic("success");
      toast.success("Accounts linked — cart, wishlist and orders are now shared");
      setLinking(false);
      router.refresh();
    } catch (err) {
      haptic("error");
      toast.error(err instanceof ApiError ? err.message : "Linking failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="flex items-center gap-4 rounded-[24px] border border-line bg-surface p-4">
        {user.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.photoUrl} alt="" className="h-16 w-16 rounded-2xl object-cover" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet font-display text-xl font-bold text-white">{initials(user.name)}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[20px] font-semibold">{user.name}</p>
          <p className="truncate text-[12px] text-ink-2">{user.username ? `@${user.username}` : "Telegram"}{user.email ? ` · ${user.email}` : ""}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[11px] font-bold text-mint">Level {user.level}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-mint" style={{ width: `${user.pct}%` }} /></span>
            <span className="text-[10.5px] text-ink-2">{user.xp} XP</span>
          </div>
        </div>
      </section>
      <p className="px-1 text-[11px] text-ink-2">NEXORA XP is just for fun — it has no monetary value.</p>

      <section className="overflow-hidden rounded-[22px] border border-line bg-surface">
        <Row icon={<Trophy className="h-4 w-4" />} label="Achievements" value={`${achievements.have}/${achievements.total}`} href="/account/achievements" external />
        <Row icon={<Package className="h-4 w-4" />} label="Demo orders" value={String(orders.length)} />
        {orders.map((o) => (
          <Link key={o.id} href={`/tg/orders/${o.id}`} className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px]">
            <span className="min-w-0"><span className="block font-mono font-semibold">{o.number}</span><span className="text-[11.5px] text-ink-2">{o.status} · {new Date(o.date).toLocaleDateString()}</span></span>
            <span className="flex items-center gap-1 tabular-nums">{money(o.total)} <ChevronRight className="h-4 w-4 text-ink-2" /></span>
          </Link>
        ))}
      </section>

      <section className="space-y-4 rounded-[22px] border border-line bg-surface p-4">
        <h2 className="flex items-center gap-2 font-display text-[16px] font-semibold"><Globe className="h-4 w-4" /> Preferences</h2>
        <Seg label="Language" value={prefs.locale} options={LOCALES.map((l) => [l, LOCALE_LABELS[l]] as const)} onChange={(v) => { haptic("select"); setPrefs({ locale: v as "en" }); }} />
        <Seg label="Currency" value={prefs.currency} options={CURRENCIES.map((c) => [c, c] as const)} onChange={(v) => { haptic("select"); setPrefs({ currency: v as "USD" }); }} />
        <Toggle label="Living Stickmen" checked={prefs.stickmen} onChange={(v) => setPrefs({ stickmen: v })} />
        <Toggle
          label="Order updates in Telegram"
          hint={user.botStarted ? "Sent by the NEXORA bot" : botUsername ? `Press Start in @${botUsername} to enable` : "Start the NEXORA bot to enable"}
          checked={notify}
          onChange={async (v) => {
            setNotify(v);
            await api("/api/telegram/prefs", { method: "PATCH", json: { notify: v } }).catch(() => setNotify(!v));
          }}
          icon={<Bell className="h-4 w-4" />}
        />
      </section>

      {user.telegramOnly && (
        <section className="rounded-[22px] border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 font-display text-[16px] font-semibold"><Link2 className="h-4 w-4" /> Link a web account</h2>
          <p className="mt-1 text-[12.5px] text-ink-2">Already shop on the NEXORA website? Link it to merge orders, cart and wishlist into one account.</p>
          {linking ? (
            <form onSubmit={linkWeb} className="mt-3 space-y-2">
              <input type="email" autoComplete="username" placeholder="Email" value={creds.email} onChange={(e) => setCreds({ ...creds, email: e.target.value })} className="h-11 w-full rounded-xl border border-line bg-bg px-3 outline-none focus:border-violet" />
              <input type="password" autoComplete="current-password" placeholder="Password" value={creds.password} onChange={(e) => setCreds({ ...creds, password: e.target.value })} className="h-11 w-full rounded-xl border border-line bg-bg px-3 outline-none focus:border-violet" />
              <button disabled={busy || !creds.email || !creds.password} className="h-11 w-full rounded-xl bg-ink font-bold text-bg disabled:opacity-50">{busy ? "Linking…" : "Link accounts"}</button>
            </form>
          ) : (
            <button onClick={() => setLinking(true)} className="mt-3 h-11 w-full rounded-xl border border-line font-semibold">Link existing account</button>
          )}
        </section>
      )}

      <a href="/" target="_blank" rel="noopener" className="flex items-center justify-center gap-2 py-2 text-[12.5px] font-semibold text-ink-2">
        Open the full NEXORA web store <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}

function Row({ icon, label, value, href, external }: { icon: React.ReactNode; label: string; value: string; href?: string; external?: boolean }) {
  const inner = (
    <span className="flex items-center gap-3 px-4 py-3.5 text-[14px]">
      <span className="text-ink-2">{icon}</span>
      <span className="flex-1 font-semibold">{label}</span>
      <span className="text-ink-2">{value}</span>
      {href && <ChevronRight className="h-4 w-4 text-ink-2" />}
    </span>
  );
  return href ? <a href={href} target={external ? "_blank" : undefined} rel="noopener" className="block border-b border-line">{inner}</a> : <div className="border-b border-line">{inner}</div>;
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-semibold text-ink-2">{label}</p>
      <div className="flex gap-1.5">
        {options.map(([v, l]) => (
          <button key={v} onClick={() => onChange(v)} aria-pressed={value === v} className={cn("flex-1 rounded-xl py-2 text-[12.5px] font-semibold", value === v ? "bg-ink text-bg" : "bg-bg text-ink-2")}>{l}</button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, hint, checked, onChange, icon }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {icon && <span className="text-ink-2">{icon}</span>}
        <div>
          <p className="text-[14px] font-semibold">{label}</p>
          {hint && <p className="text-[11.5px] text-ink-2">{hint}</p>}
        </div>
      </div>
      <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-mint" : "bg-surface-2")}>
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
      </button>
    </div>
  );
}
