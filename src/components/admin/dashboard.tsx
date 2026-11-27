"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Funnel, FunnelChart, LabelList } from "recharts";
import { Info } from "lucide-react";
import type { Metrics } from "@/server/analytics-admin";
import { api } from "@/hooks/use-shop";
import { Kpi, PageHead, Panel, Pill, usd, aInput } from "./ui";
import { cn } from "@/lib/utils";

const RANGES = [["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["custom", "Custom"]] as const;
const STATUS_COLORS: Record<string, string> = {
  PENDING: "#9295A5", CONFIRMED: "#528BFF", PROCESSING: "#8B5CF6", PACKED: "#C084FC", SHIPPED_SIMULATED: "#FFC857", DELIVERED_SIMULATED: "#A3FF78", CANCELLED: "#FF6B6B", REFUNDED_SIMULATED: "#F87171",
};
const tip = { contentStyle: { background: "var(--bg-2)", border: "1px solid var(--line-strong)", borderRadius: 10, fontSize: 12 }, labelStyle: { color: "var(--text-2)" } };

export function Dashboard({ variant }: { variant: "overview" | "analytics" }) {
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [seeded, setSeeded] = useState(true);
  const qs = `range=${range}${range === "custom" ? `&from=${from}&to=${to}` : ""}&seeded=${seeded ? 1 : 0}`;
  const q = useQuery({ queryKey: ["admin-metrics", qs], queryFn: () => api<Metrics>(`/api/admin/analytics?${qs}`), placeholderData: keepPreviousData, enabled: range !== "custom" || !!from });
  const m = q.data;

  return (
    <div>
      <PageHead
        title={variant === "overview" ? "Dashboard" : "Analytics"}
        sub="Computed from stored demonstration events and orders. Seeded example data is flagged and can be excluded."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-line p-0.5" role="radiogroup" aria-label="Date range">
              {RANGES.map(([v, l]) => (
                <button key={v} role="radio" aria-checked={range === v} onClick={() => setRange(v)} className={cn("rounded-md px-2.5 py-1 text-[12px] font-semibold", range === v ? "bg-blue text-white" : "text-ink-2 hover:text-ink")}>{l}</button>
              ))}
            </div>
            {range === "custom" && (
              <div className="flex items-center gap-1.5">
                <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className={`${aInput} h-8 w-36 text-[12px]`} />
                <input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className={`${aInput} h-8 w-36 text-[12px]`} />
              </div>
            )}
            <label className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold">
              <input type="checkbox" checked={seeded} onChange={(e) => setSeeded(e.target.checked)} className="accent-[var(--blue)]" /> Include seeded examples
            </label>
          </div>
        }
      />

      {m && m.seeded.inRange > 0 && m.seeded.included && (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[12.5px]">
          <Info className="h-4 w-4 text-warn" /> {m.seeded.inRange} of the orders in this range are <strong>seeded example data</strong> created by the seed script, not real visitor activity.
        </p>
      )}

      {!m ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
      ) : (
        <div className={cn("space-y-4 transition-opacity", q.isFetching && "opacity-70")}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Simulated revenue" value={usd(m.totals.revenue)} sub="Excludes cancelled & refunded" tone="mint" />
            <Kpi label="Demo orders" value={String(m.totals.orders)} sub={`AOV ${usd(m.totals.aov)}`} tone="blue" />
            <Kpi label="Users" value={String(m.totals.users)} sub={`${m.totals.newUsers} new in range`} />
            <Kpi label="Cart abandonment" value={`${m.totals.abandonment}%`} sub={`${m.totals.addToCart} adds → ${m.totals.placed} orders`} tone="warn" />
          </div>

          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <Panel title="Orders & simulated revenue">
              <div className="h-64">
                <ResponsiveContainer>
                  <AreaChart data={m.series} margin={{ left: -10, right: 4, top: 4 }}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#528BFF" stopOpacity={0.35} /><stop offset="1" stopColor="#528BFF" stopOpacity={0} /></linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fill: "var(--text-2)", fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={24} />
                    <YAxis yAxisId="r" tick={{ fill: "var(--text-2)", fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="o" orientation="right" hide />
                    <Tooltip {...tip} formatter={(v, n) => (n === "revenue" ? usd(Number(v)) : v)} />
                    <Area yAxisId="r" type="monotone" dataKey="revenue" stroke="#528BFF" fill="url(#rev)" strokeWidth={2} />
                    <Area yAxisId="o" type="monotone" dataKey="orders" stroke="#A3FF78" fill="transparent" strokeWidth={1.5} strokeDasharray="4 4" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel title="Order status distribution">
              {m.statuses.length === 0 ? <p className="text-[13px] text-ink-2">No orders in range.</p> : (
                <div className="flex items-center gap-4">
                  <div className="h-44 w-44 shrink-0">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={m.statuses} dataKey="count" nameKey="status" innerRadius={48} outerRadius={78} paddingAngle={2} stroke="none">
                          {m.statuses.map((s) => <Cell key={s.status} fill={STATUS_COLORS[s.status]} />)}
                        </Pie>
                        <Tooltip {...tip} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-1 text-[12px]">
                    {m.statuses.map((s) => (
                      <li key={s.status} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[s.status] }} />{s.status.replace(/_/g, " ").toLowerCase()} <span className="font-bold tabular-nums">{s.count}</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="Popular categories (revenue)">
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={m.categories.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="category" tick={{ fill: "var(--text-2)", fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                    <Tooltip {...tip} formatter={(v) => usd(Number(v))} cursor={{ fill: "var(--surface)" }} />
                    <Bar dataKey="revenue" fill="#8B5CF6" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel title="Most viewed products">
              <RankList rows={m.topViewed.map((p) => ({ label: p.title ?? "Deleted product", value: `${p.views} views`, img: p.thumbnail }))} />
            </Panel>
            <Panel title="Most purchased (demo)">
              <RankList rows={m.topSold.map((p) => ({ label: p.title, value: `${p.qty} sold · ${usd(p.revenue)}` }))} />
            </Panel>
          </div>

          {variant === "analytics" && (
            <div className="grid gap-4 xl:grid-cols-2">
              <Panel title="Conversion funnel">
                <div className="h-64">
                  <ResponsiveContainer>
                    <FunnelChart>
                      <Tooltip {...tip} />
                      <Funnel dataKey="value" isAnimationActive data={[
                        { name: "Added to cart", value: m.totals.addToCart, fill: "#528BFF" },
                        { name: "Started checkout", value: m.totals.checkoutStart, fill: "#8B5CF6" },
                        { name: "Placed demo order", value: m.totals.placed, fill: "#A3FF78" },
                      ]}>
                        <LabelList position="right" fill="var(--text)" stroke="none" dataKey="name" fontSize={12} />
                      </Funnel>
                    </FunnelChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel title="Category breakdown">
                <table className="w-full text-[13px]">
                  <thead><tr className="text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><th className="py-2">Category</th><th className="text-right">Line items</th><th className="text-right">Revenue</th></tr></thead>
                  <tbody>{m.categories.map((c) => <tr key={c.category} className="border-t border-line"><td className="py-2">{c.category}</td><td className="text-right tabular-nums">{c.items}</td><td className="text-right tabular-nums">{usd(c.revenue)}</td></tr>)}</tbody>
                </table>
              </Panel>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="Recent orders" actions={<Link href="/admin/orders" className="text-[12px] font-semibold text-blue">All →</Link>}>
              <ul className="divide-y divide-line text-[13px]">
                {m.recentOrders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0"><span className="font-mono font-semibold">{o.number}</span> {o.isSeeded && <Pill tone="warn">seed</Pill>}<span className="block truncate text-[11.5px] text-ink-2">{o.customerName}</span></span>
                    <span className="tabular-nums">{usd(o.total)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Recent admin activity" actions={<Link href="/admin/logs" className="text-[12px] font-semibold text-blue">Log →</Link>}>
              <ul className="space-y-2 text-[12.5px]">
                {m.recentAudit.map((a) => (
                  <li key={a.id}><span className="font-mono text-blue">{a.action}</span> <span className="text-ink-2">by {a.actor?.name ?? "anonymous"} · {new Date(a.createdAt).toLocaleString()}</span></li>
                ))}
              </ul>
            </Panel>
            <Panel title="External API health" actions={<Link href="/admin/integrations" className="text-[12px] font-semibold text-blue">Manage →</Link>}>
              <ul className="space-y-3 text-[13px]">
                {m.providers.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2"><span className={cn("h-2 w-2 rounded-full", p.status === "up" ? "bg-mint" : p.status === "down" ? "bg-danger" : "bg-warn")} />{p.name}</span>
                    <span className="text-right text-[11.5px] text-ink-2">{p.importedCount} products<br />{p.lastSuccessAt ? `synced ${new Date(p.lastSuccessAt).toLocaleString()}` : "never synced"}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
          <p className="text-[11.5px] text-ink-2">Total catalog: {m.totals.products} non-archived products.</p>
        </div>
      )}
    </div>
  );
}

function RankList({ rows }: { rows: { label: string; value: string; img?: string }[] }) {
  if (!rows.length) return <p className="text-[13px] text-ink-2">No data in range.</p>;
  return (
    <ol className="space-y-2">
      {rows.map((r, i) => (
        <li key={i} className="flex items-center gap-2.5 text-[13px]">
          <span className="w-4 font-mono text-[11px] text-ink-2">{i + 1}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {r.img && <img src={r.img} alt="" className="h-7 w-7 rounded-md bg-surface object-contain" />}
          <span className="min-w-0 flex-1 truncate">{r.label}</span>
          <span className="shrink-0 text-[11.5px] text-ink-2">{r.value}</span>
        </li>
      ))}
    </ol>
  );
}
