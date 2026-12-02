"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bot, RefreshCw, Send, Link2, CheckCircle2, XCircle, AlertTriangle, BellRing } from "lucide-react";
import type { TelegramConfig } from "@/lib/telegram/config";
import { BOT_COMMANDS } from "@/lib/telegram/config";
import { api } from "@/hooks/use-shop";
import { aGhost, aInput, aPrimary, ALabel, AToggle, Kpi, Panel, Pill, useAdminAction } from "./ui";
import { cn } from "@/lib/utils";

interface Status {
  bot: { configured: false } | { configured: true; ok: true; me: { id: number; username: string; first_name: string }; webhook: { url: string; pending_update_count: number; last_error_date?: number; last_error_message?: string } } | { configured: true; ok: false; error: string };
  expectedWebhookUrl: string;
  miniAppUrl: string;
  botUsername: string | null;
  secrets: { botToken: boolean; webhookSecret: boolean };
  stats: { totalUsers: number; startedUsers: number; activeUsers: number; launches: number; launches7d: number; lastUpdate: { receivedAt: string; kind: string; status: string } | null; delivery: Record<string, number>; updates: Record<string, number> };
}
interface TUser { id: string; name: string; email: string | null; telegramId: string; username: string | null; botStarted: boolean; notify: boolean; createdAt: string; lastSeen: string | null; webLinked: boolean; orders: number }

const TABS = ["Overview", "Bot configuration", "Telegram users", "Mini App", "Notifications"] as const;

export function TelegramControl({ config, canEditContent, canSetup, canViewUsers, me, users }: { config: TelegramConfig; canEditContent: boolean; canSetup: boolean; canViewUsers: boolean; me: { linked: boolean; adminNotify: boolean }; users: TUser[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [cfg, setCfg] = useState(config);
  const { run, busy } = useAdminAction();
  const status = useQuery({ queryKey: ["tg-status"], queryFn: () => api<Status>("/api/admin/telegram/status"), refetchInterval: 30_000 });
  const s = status.data;
  const dirty = JSON.stringify(cfg) !== JSON.stringify(config);
  const save = () => run("/api/admin/config/telegram", { method: "PUT", json: { value: cfg, mode: "publish" } }, "Telegram settings published");
  const set = <K extends keyof TelegramConfig>(k: K, v: TelegramConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line p-1">
        {TABS.filter((t) => t !== "Telegram users" || canViewUsers).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("rounded-lg px-3 py-1.5 text-[12.5px] font-semibold", tab === t ? "bg-blue text-white" : "text-ink-2 hover:text-ink")}>{t}</button>
        ))}
        {dirty && canEditContent && (
          <button disabled={busy} onClick={save} className={`${aPrimary} ml-auto h-8`}>Publish changes</button>
        )}
      </div>

      {tab === "Overview" && (
        <div className="space-y-4">
          {!s ? <div className="skeleton h-40 rounded-2xl" /> : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Kpi label="Telegram users" value={String(s.stats.totalUsers)} sub={`${s.stats.startedUsers} started the bot`} tone="blue" />
                <Kpi label="Active (7 days)" value={String(s.stats.activeUsers)} />
                <Kpi label="Mini App launches" value={String(s.stats.launches)} sub={`${s.stats.launches7d} in 7 days`} tone="mint" />
                <Kpi label="Notifications sent" value={String(s.stats.delivery.sent ?? 0)} sub={`${s.stats.delivery.failed ?? 0} failed · ${s.stats.delivery.skipped ?? 0} skipped`} tone="violet" />
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                <Panel title="Bot connection" actions={<button onClick={() => status.refetch()} className={`${aGhost} h-8`} aria-label="Refresh"><RefreshCw className={cn("h-4 w-4", status.isFetching && "animate-spin")} /></button>}>
                  {!s.bot.configured ? (
                    <Missing text="TELEGRAM_BOT_TOKEN is not set as a Cloudflare secret. Follow docs/TELEGRAM_SETUP.md." />
                  ) : !s.bot.ok ? (
                    <p className="flex items-center gap-2 text-[13px] text-danger"><XCircle className="h-4 w-4" /> Bot API unreachable: {s.bot.error}</p>
                  ) : (
                    <dl className="grid grid-cols-[130px_1fr] gap-y-2 text-[13px]">
                      <dt className="text-ink-2">Status</dt><dd className="flex items-center gap-1.5 text-mint"><CheckCircle2 className="h-4 w-4" /> Connected</dd>
                      <dt className="text-ink-2">Bot</dt><dd className="font-semibold">@{s.bot.me.username} <span className="text-ink-2">({s.bot.me.first_name})</span></dd>
                      <dt className="text-ink-2">Bot ID</dt><dd className="font-mono">{s.bot.me.id}</dd>
                    </dl>
                  )}
                </Panel>
                <Panel title="Webhook">
                  <dl className="grid grid-cols-[130px_1fr] gap-y-2 text-[13px]">
                    <dt className="text-ink-2">Expected URL</dt><dd className="break-all font-mono text-[11.5px]">{s.expectedWebhookUrl}</dd>
                    {s.bot.configured && s.bot.ok && (
                      <>
                        <dt className="text-ink-2">Registered</dt>
                        <dd>{s.bot.webhook.url === s.expectedWebhookUrl ? <Pill tone="mint">matches</Pill> : s.bot.webhook.url ? <Pill tone="warn">different URL</Pill> : <Pill tone="danger">not set</Pill>}</dd>
                        <dt className="text-ink-2">Pending updates</dt><dd>{s.bot.webhook.pending_update_count}</dd>
                        {s.bot.webhook.last_error_message && (<><dt className="text-ink-2">Last error</dt><dd className="text-danger">{s.bot.webhook.last_error_message}</dd></>)}
                      </>
                    )}
                    <dt className="text-ink-2">Secret token</dt><dd>{s.secrets.webhookSecret ? <Pill tone="mint">configured</Pill> : <Pill tone="danger">missing</Pill>}</dd>
                    <dt className="text-ink-2">Last update</dt><dd>{s.stats.lastUpdate ? `${new Date(s.stats.lastUpdate.receivedAt).toLocaleString()} · ${s.stats.lastUpdate.kind} · ${s.stats.lastUpdate.status}` : "none yet"}</dd>
                    <dt className="text-ink-2">Updates</dt><dd>{Object.entries(s.stats.updates).map(([k, v]) => `${k}: ${v}`).join(" · ") || "—"}</dd>
                  </dl>
                  {canSetup && (
                    <button
                      disabled={busy || !s.bot.configured}
                      onClick={async () => {
                        const r = await run<{ results: Record<string, string> }>("/api/admin/telegram/setup", { method: "POST" }, "Bot setup applied");
                        if (r) status.refetch();
                      }}
                      className={`${aPrimary} mt-4`}
                    >
                      <Bot className="h-4 w-4" /> Apply webhook, commands & menu button
                    </button>
                  )}
                </Panel>
              </div>
              <Panel title="Mini App">
                <p className="text-[13px]">URL: <span className="font-mono text-[12px]">{s.miniAppUrl}</span></p>
                <p className="mt-1 text-[13px]">Bot username: {s.botUsername ? <b>@{s.botUsername}</b> : <span className="text-warn">TELEGRAM_BOT_USERNAME not set</span>}</p>
              </Panel>
            </>
          )}
        </div>
      )}

      {tab === "Bot configuration" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="Messages">
            <fieldset disabled={!canEditContent} className="space-y-3">
              <ALabel label="Welcome message (/start) — Telegram HTML" hint="Allowed tags: <b> <i> <u> <a> <code>"><textarea rows={6} value={cfg.welcomeMessage} onChange={(e) => set("welcomeMessage", e.target.value)} className={`${aInput} h-auto py-2 font-mono text-[12px]`} /></ALabel>
              <ALabel label="About (/about)"><textarea rows={4} value={cfg.aboutText} onChange={(e) => set("aboutText", e.target.value)} className={`${aInput} h-auto py-2 font-mono text-[12px]`} /></ALabel>
              <ALabel label="Support (/support)"><textarea rows={3} value={cfg.supportText} onChange={(e) => set("supportText", e.target.value)} className={`${aInput} h-auto py-2 font-mono text-[12px]`} /></ALabel>
              <ALabel label="Support contact username (no @)"><input value={cfg.supportUsername} onChange={(e) => set("supportUsername", e.target.value)} className={aInput} /></ALabel>
              <ALabel label="Order confirmation template" hint="Placeholders: {number} {items} {total}"><textarea rows={4} value={cfg.orderTemplate} onChange={(e) => set("orderTemplate", e.target.value)} className={`${aInput} h-auto py-2 font-mono text-[12px]`} /></ALabel>
            </fieldset>
          </Panel>
          <div className="space-y-4">
            <Panel title="Profile & menu button">
              <fieldset disabled={!canEditContent} className="space-y-3">
                <ALabel label="Menu button text"><input value={cfg.menuButtonText} onChange={(e) => set("menuButtonText", e.target.value)} className={aInput} /></ALabel>
                <ALabel label="Short description (bot profile)"><input value={cfg.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} className={aInput} /></ALabel>
                <ALabel label="Description (empty-chat screen)"><textarea rows={3} value={cfg.description} onChange={(e) => set("description", e.target.value)} className={`${aInput} h-auto py-2`} /></ALabel>
              </fieldset>
              <p className="mt-3 text-[11.5px] text-ink-2">After publishing, press “Apply webhook, commands & menu button” on Overview to push these to Telegram.</p>
            </Panel>
            <Panel title="Commands">
              <ul className="space-y-1 text-[13px]">{BOT_COMMANDS.map((c) => <li key={c.command}><span className="font-mono text-blue">/{c.command}</span> — {c.description}</li>)}</ul>
            </Panel>
          </div>
        </div>
      )}

      {tab === "Telegram users" && (
        <Panel title={`Telegram users (${users.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead className="text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><tr><th className="py-2">User</th><th>Telegram ID</th><th>Linked account</th><th>Bot</th><th className="text-right">Orders</th><th className="text-right">Joined</th><th className="text-right">Last seen</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-line">
                    <td className="py-2"><span className="font-semibold">{u.name}</span>{u.username && <span className="block text-[11.5px] text-ink-2">@{u.username}</span>}</td>
                    <td className="font-mono text-[12px]">{u.telegramId}</td>
                    <td>{u.webLinked ? <span className="text-[12px]">{u.email}</span> : <Pill>Telegram only</Pill>}</td>
                    <td>{u.botStarted ? <Pill tone="mint">{u.notify ? "started" : "muted"}</Pill> : <Pill>not started</Pill>}</td>
                    <td className="text-right tabular-nums">{u.orders}</td>
                    <td className="text-right text-[12px] text-ink-2">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="text-right text-[12px] text-ink-2">{u.lastSeen ? new Date(u.lastSeen).toLocaleString() : "—"}</td>
                  </tr>
                ))}
                {users.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-ink-2">No Telegram users yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11.5px] text-ink-2">Full activity and order history per user: Users page.</p>
        </Panel>
      )}

      {tab === "Mini App" && (
        <Panel title="Mini App settings">
          <fieldset disabled={!canEditContent} className="space-y-4">
            <ALabel label="Theme">
              <select value={cfg.miniApp.defaultTheme} onChange={(e) => set("miniApp", { ...cfg.miniApp, defaultTheme: e.target.value as TelegramConfig["miniApp"]["defaultTheme"] })} className={`${aInput} w-60`}>
                <option value="telegram">Follow Telegram theme</option><option value="dark">Always dark</option><option value="light">Always light</option>
              </select>
            </ALabel>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["showStickmen", "Living Stickmen (mobile-tuned)"],
                  ["show3dHero", "3D hero card (capable devices only)"],
                  ["showPromotions", "Demo promotions on home"],
                  ["showCollections", "Featured collection on home"],
                  ["showRecentlyViewed", "Recently viewed on home"],
                  ["haptics", "Haptic feedback"],
                ] as const
              ).map(([k, l]) => (
                <AToggle key={k} checked={cfg.miniApp[k]} onChange={(v) => set("miniApp", { ...cfg.miniApp, [k]: v })} label={l} />
              ))}
            </div>
            <p className="text-[11.5px] text-ink-2">Navigation: Home · Catalog · Worlds · Saved · Cart · Profile. Homepage content and catalog come from the same CMS and database as the web store.</p>
          </fieldset>
        </Panel>
      )}

      {tab === "Notifications" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title="What to send">
            <fieldset disabled={!canEditContent} className="space-y-3">
              {(
                [
                  ["customerOrderUpdates", "Customers: order confirmations & status updates (only users who started the bot)"],
                  ["newOrder", "Admins: new demo orders"],
                  ["newUser", "Admins: new registrations"],
                  ["cancellation", "Admins: order cancellations"],
                  ["errors", "Admins: server errors (max 3 per 10 min)"],
                  ["syncFailures", "Admins: catalog sync failures (max 3 per 10 min)"],
                ] as const
              ).map(([k, l]) => (
                <AToggle key={k} checked={cfg.notifications[k]} onChange={(v) => set("notifications", { ...cfg.notifications, [k]: v })} label={l} />
              ))}
            </fieldset>
          </Panel>
          <Panel title="My admin alerts">
            {me.linked ? (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-[13px] text-mint"><CheckCircle2 className="h-4 w-4" /> Your Telegram chat is linked.</p>
                <AToggle checked={me.adminNotify} onChange={(v) => run("/api/admin/telegram/me", { method: "PATCH", json: { adminNotify: v } }, v ? "Admin alerts on" : "Admin alerts off")} label="Receive admin alerts" />
                <div className="flex flex-wrap gap-2">
                  <button disabled={busy} onClick={() => run("/api/admin/telegram/test", { method: "POST" }, "Test notification sent")} className={aPrimary}><BellRing className="h-4 w-4" /> Send test notification</button>
                  <button disabled={busy} onClick={() => run("/api/admin/telegram/me", { method: "PATCH", json: { unlink: true } }, "Chat unlinked")} className={aGhost}>Unlink</button>
                </div>
              </div>
            ) : (
              <LinkMyChat />
            )}
            <p className="mt-4 text-[11.5px] text-ink-2">Messages go only to chats that pressed Start. There is no broadcast or bulk-message feature; test messages go to your own chat only, rate-limited and audit-logged.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}

function Missing({ text }: { text: string }) {
  return <p className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn/10 p-3 text-[13px]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" /> {text}</p>;
}

function LinkMyChat() {
  const { run, busy } = useAdminAction();
  const [url, setUrl] = useState<string | null>(null);
  return url ? (
    <div className="space-y-2">
      <a href={url} target="_blank" rel="noopener" className={aPrimary}><Send className="h-4 w-4" /> Open bot and press Start</a>
      <p className="text-[12px] text-ink-2">The link works once and expires in 15 minutes. Then reload this page.</p>
    </div>
  ) : (
    <button
      disabled={busy}
      onClick={async () => {
        const r = await run<{ url: string }>("/api/admin/telegram/link-code", { method: "POST" });
        if (r) setUrl(r.url);
      }}
      className={aPrimary}
    >
      <Link2 className="h-4 w-4" /> Connect my Telegram
    </button>
  );
}
