import { pageAdmin } from "@/lib/auth/session";
import { collectHealth } from "@/server/health";
import { PageHead, Panel, Pill, Kpi } from "@/components/admin/ui";

export const metadata = { title: "System health" };
export const dynamic = "force-dynamic";

async function timed<T>(fn: () => Promise<T>) {
  const t = performance.now();
  const health = await fn();
  return { health, ms: Math.round(performance.now() - t) };
}

export default async function AdminHealth() {
  await pageAdmin("integrations.manage");
  const { health: h, ms: renderMs } = await timed(collectHealth);
  return (
    <div className="space-y-4">
      <PageHead title="System health" sub="Live checks from this request. Credentials and connection strings are never shown." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Runtime" value={h.runtime.startsWith("cloudflare") ? "Workers" : "Node"} sub={h.runtime} tone="blue" />
        <Kpi label="Database" value={h.db.ok ? `${h.db.latencyMs} ms` : "DOWN"} sub={h.db.ok ? `catalog query ${h.db.catalogQueryMs} ms` : "Neon/Hyperdrive unreachable"} tone={h.db.ok ? "mint" : "warn"} />
        <Kpi label="Errors (24 h)" value={String(h.errorCount24h)} tone={h.errorCount24h ? "warn" : "mint"} />
        <Kpi label="Health check" value={`${renderMs} ms`} sub="server time for this page's checks" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Telegram webhook">
          {!h.bot.configured ? (
            <p className="text-[13px] text-warn">Bot token not configured.</p>
          ) : "username" in h.bot ? (
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-[13px]">
              <dt className="text-ink-2">Bot</dt><dd>@{h.bot.username}</dd>
              <dt className="text-ink-2">Webhook</dt><dd className="break-all font-mono text-[11.5px]">{h.bot.webhookUrl || <Pill tone="danger">not registered</Pill>}</dd>
              <dt className="text-ink-2">Pending updates</dt><dd>{h.bot.pending}</dd>
              <dt className="text-ink-2">Last delivery error</dt><dd className={h.bot.lastError ? "text-danger" : ""}>{h.bot.lastError ? `${h.bot.lastError} (${new Date(h.bot.lastErrorAt!).toLocaleString()})` : "none"}</dd>
            </dl>
          ) : (
            <p className="text-[13px] text-danger">Bot API unreachable.</p>
          )}
        </Panel>
        <Panel title="Scheduled jobs & sync">
          <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-[13px]">
            <dt className="text-ink-2">Last cron run</dt><dd>{h.lastCron ? `${h.lastCron.createdAt.toLocaleString()} · ${h.lastCron.message}` : "none recorded yet"}</dd>
            <dt className="text-ink-2">Last good sync</dt><dd>{"lastSync" in h && h.lastSync ? `${h.lastSync.providerId} · ${h.lastSync.createdAt.toLocaleString()} (${h.lastSync.status})` : "—"}</dd>
          </dl>
        </Panel>
      </div>
      <Panel title="External product APIs">
        <table className="w-full text-[13px]">
          <thead className="text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><tr><th className="py-2">Provider</th><th>Status</th><th className="text-right">Products</th><th className="text-right">Latency</th><th className="text-right">Failures</th><th className="text-right">Last success</th></tr></thead>
          <tbody>
            {h.providers.map((p) => (
              <tr key={p.id} className="border-t border-line">
                <td className="py-2 font-semibold">{p.name}{!p.enabled && <Pill>disabled</Pill>}</td>
                <td><Pill tone={p.status === "up" ? "mint" : p.status === "down" ? "danger" : "warn"}>{p.status}</Pill></td>
                <td className="text-right tabular-nums">{p.importedCount}</td>
                <td className="text-right tabular-nums">{p.lastLatencyMs ? `${p.lastLatencyMs} ms` : "—"}</td>
                <td className="text-right tabular-nums">{p.failedRequests}</td>
                <td className="text-right text-[12px] text-ink-2">{p.lastSuccessAt ? p.lastSuccessAt.toLocaleString() : "never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11.5px] text-ink-2">Products stay in PostgreSQL, so the store keeps working during provider outages.</p>
      </Panel>
      <Panel title="Recent errors & warnings">
        {h.errors.length === 0 ? <p className="text-[13px] text-ink-2">Nothing recorded.</p> : (
          <ul className="divide-y divide-line text-[13px]">
            {h.errors.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
                <Pill tone={e.level === "error" ? "danger" : "warn"}>{e.level}</Pill>
                <span className="font-mono text-[11px] text-blue">{e.source}</span>
                <span className="min-w-0 flex-1">{e.message}</span>
                <span className="text-[11.5px] text-ink-2">{e.createdAt.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
