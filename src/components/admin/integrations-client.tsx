"use client";
import { useState } from "react";
import { RefreshCw, Globe } from "lucide-react";
import { aGhost, aInput, aPrimary, AToggle, Panel, Pill, useAdminAction } from "./ui";
import { cn } from "@/lib/utils";

interface Provider { id: string; name: string; endpoint: string; enabled: boolean; autoSync: boolean; syncIntervalMin: number; status: string; lastSuccessAt: string | null; lastAttemptAt: string | null; importedCount: number; failedRequests: number; lastLatencyMs: number | null }
interface Log { id: string; providerId: string; trigger: string; status: string; created: number; updated: number; skipped: number; duplicates: number; message: string; durationMs: number; createdAt: string }

export function IntegrationsClient({ providers, logs, cronConfigured }: { providers: Provider[]; logs: Log[]; cronConfigured: boolean }) {
  const { run, busy } = useAdminAction();
  const [syncing, setSyncing] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "failed">("all");
  const sync = async (id: string) => {
    setSyncing(id);
    const r = await run<{ status: string; created: number; updated: number; duplicates: number; message: string }>(`/api/admin/integrations/${id}/sync`, { method: "POST" });
    setSyncing(null);
    if (r) {
      const { toast } = await import("sonner");
      (r.status === "failed" ? toast.error : toast.success)(`${id}: ${r.status} — +${r.created} new, ${r.updated} updated, ${r.duplicates} duplicates skipped. ${r.status === "failed" ? r.message : ""}`);
    }
  };
  const shown = filter === "failed" ? logs.filter((l) => l.status === "failed") : logs;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        {providers.map((p) => (
          <ProviderCard key={p.id} p={p} busy={busy} syncing={syncing === p.id} onSync={() => sync(p.id)} onSave={(data) => run(`/api/admin/integrations/${p.id}`, { method: "PATCH", json: data }, "Provider settings saved")} />
        ))}
      </div>
      {!cronConfigured && <p className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[12.5px]">Automatic sync needs <code className="font-mono">CRON_SECRET</code> set and the Vercel Cron in <code className="font-mono">vercel.json</code>. Manual sync always works.</p>}
      <Panel title="Synchronization history & error log" actions={
        <div className="flex rounded-lg border border-line p-0.5 text-[12px]">
          {(["all", "failed"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={cn("rounded-md px-2 py-0.5 font-semibold", filter === f && "bg-blue text-white")}>{f}</button>)}
        </div>
      }>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[12.5px]">
            <thead className="text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><tr><th className="py-2">When</th><th>Provider</th><th>Trigger</th><th>Result</th><th className="text-right">New</th><th className="text-right">Updated</th><th className="text-right">Dupes</th><th className="text-right">Skipped</th><th className="text-right">ms</th><th>Message</th></tr></thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="py-2 text-ink-2">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="font-semibold">{l.providerId}</td>
                  <td>{l.trigger}</td>
                  <td><Pill tone={l.status === "success" ? "mint" : l.status === "partial" ? "warn" : "danger"}>{l.status}</Pill></td>
                  <td className="text-right tabular-nums">{l.created}</td>
                  <td className="text-right tabular-nums">{l.updated}</td>
                  <td className="text-right tabular-nums">{l.duplicates}</td>
                  <td className="text-right tabular-nums">{l.skipped}</td>
                  <td className="text-right tabular-nums">{l.durationMs}</td>
                  <td className="max-w-[260px] truncate text-ink-2" title={l.message}>{l.message}</td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={10} className="py-6 text-center text-ink-2">No entries.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function ProviderCard({ p, busy, syncing, onSync, onSave }: { p: Provider; busy: boolean; syncing: boolean; onSync: () => void; onSave: (d: { enabled: boolean; autoSync: boolean; syncIntervalMin: number }) => void }) {
  const [v, setV] = useState({ enabled: p.enabled, autoSync: p.autoSync, syncIntervalMin: p.syncIntervalMin });
  const dirty = v.enabled !== p.enabled || v.autoSync !== p.autoSync || v.syncIntervalMin !== p.syncIntervalMin;
  return (
    <Panel title={p.name} actions={<Pill tone={p.status === "up" ? "mint" : p.status === "down" ? "danger" : "warn"}>{p.status}</Pill>}>
      <p className="flex items-center gap-1.5 font-mono text-[11.5px] text-ink-2"><Globe className="h-3.5 w-3.5" /> {p.endpoint}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
        <div><dt className="text-ink-2">Imported</dt><dd className="font-display text-xl font-semibold">{p.importedCount}</dd></div>
        <div><dt className="text-ink-2">Failed requests</dt><dd className={cn("font-display text-xl font-semibold", p.failedRequests > 0 && "text-danger")}>{p.failedRequests}</dd></div>
        <div><dt className="text-ink-2">Last success</dt><dd>{p.lastSuccessAt ? new Date(p.lastSuccessAt).toLocaleString() : "never"}</dd></div>
        <div><dt className="text-ink-2">Last attempt</dt><dd>{p.lastAttemptAt ? new Date(p.lastAttemptAt).toLocaleString() : "never"}{p.lastLatencyMs ? ` · ${p.lastLatencyMs}ms` : ""}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-4">
        <AToggle checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="Enabled" />
        <AToggle checked={v.autoSync} onChange={(x) => setV({ ...v, autoSync: x })} label="Auto-sync" />
        <label className="flex items-center gap-2 text-[12.5px] font-semibold">every <input type="number" min={15} max={10080} value={v.syncIntervalMin} onChange={(e) => setV({ ...v, syncIntervalMin: Number(e.target.value) })} className={`${aInput} h-8 w-20`} /> min</label>
        <div className="ml-auto flex gap-2">
          {dirty && <button disabled={busy} onClick={() => onSave(v)} className={aGhost}>Save</button>}
          <button disabled={busy || !p.enabled} onClick={onSync} className={aPrimary}><RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} /> {syncing ? "Syncing…" : "Sync now"}</button>
        </div>
      </div>
    </Panel>
  );
}
