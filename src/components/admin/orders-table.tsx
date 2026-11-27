"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, X } from "lucide-react";
import { api } from "@/hooks/use-shop";
import { aGhost, aInput, aPrimary, Pill, useAdminAction, usd } from "./ui";
import { cn } from "@/lib/utils";

interface Row { id: string; number: string; createdAt: string; status: string; statusLabel: string; customerName: string; customerEmail: string; total: number; isSeeded: boolean; userId: string | null; items: number }

const tone = (s: string) => (s === "DELIVERED_SIMULATED" ? "mint" : s === "CANCELLED" || s === "REFUNDED_SIMULATED" ? "danger" : s === "SHIPPED_SIMULATED" ? "warn" : s === "PENDING" ? "neutral" : "blue") as "mint";

export function OrdersTable({ rows, total, page, per, q, status, counts, labels }: { rows: Row[]; total: number; page: number; per: number; q: string; status: string; counts: Record<string, number>; labels: Record<string, string> }) {
  const router = useRouter();
  const [query, setQuery] = useState(q);
  const [open, setOpen] = useState<string | null>(null);
  const nav = (p: Record<string, string>) => {
    const s = new URLSearchParams({ q, status, ...p });
    for (const [k, v] of [...s.entries()]) if (!v) s.delete(k);
    router.push(`/admin/orders?${s}`);
  };
  const pages = Math.max(1, Math.ceil(total / per));
  const exportQs = new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}) }).toString();

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        <button onClick={() => nav({ status: "", page: "" })} className={cn(aGhost, "h-8", !status && "border-blue text-blue")}>All</button>
        {Object.entries(labels).map(([k, l]) => (
          <button key={k} onClick={() => nav({ status: k, page: "" })} className={cn(aGhost, "h-8", status === k && "border-blue text-blue")}>{l} <span className="text-ink-2">{counts[k] ?? 0}</span></button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); nav({ q: query, page: "" }); }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Order number, email or name…" className={`${aInput} w-72`} aria-label="Search orders" />
        </form>
        <a href={`/api/admin/orders/export${exportQs ? `?${exportQs}` : ""}`} className={`${aGhost} ml-auto`}><Download className="h-4 w-4" /> Export CSV</a>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead className="bg-bg-2 text-left font-mono text-[10px] uppercase tracking-widest text-ink-2">
            <tr><th className="p-3">Order</th><th>Customer</th><th>Status</th><th className="text-right">Items</th><th className="text-right">Total</th><th className="p-3 text-right">Placed</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => setOpen(r.id)} className="cursor-pointer border-t border-line hover:bg-surface">
                <td className="p-3 font-mono font-semibold">{r.number} {r.isSeeded && <Pill tone="warn">seed</Pill>}</td>
                <td><span className="block">{r.customerName}</span><span className="text-[11.5px] text-ink-2">{r.customerEmail}{!r.userId && " · guest"}</span></td>
                <td><Pill tone={tone(r.status)}>{r.statusLabel}</Pill></td>
                <td className="text-right tabular-nums">{r.items}</td>
                <td className="text-right tabular-nums">{usd(r.total)}</td>
                <td className="p-3 text-right text-[12px] text-ink-2">{new Date(r.createdAt).toLocaleString()}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-10 text-center text-ink-2">No orders.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-[12px]">
        <button disabled={page <= 1} onClick={() => nav({ page: String(page - 1) })} className={aGhost}>Previous</button>
        <span className="text-ink-2">Page {page} / {pages}</span>
        <button disabled={page >= pages} onClick={() => nav({ page: String(page + 1) })} className={aGhost}>Next</button>
      </div>
      {open && <OrderDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

interface Detail {
  id: string; number: string; status: string; statusLabel: string; customerName: string; customerEmail: string; customerPhone: string; addressLine: string; city: string; country: string; postalCode: string;
  deliveryMethod: string; subtotal: string; discountTotal: string; shippingTotal: string; total: string; promoCode: string | null; isSeeded: boolean; createdAt: string;
  items: { id: string; title: string; quantity: number; unitPrice: string; lineTotal: string; thumbnail: string }[];
  history: { id: string; status: string; note: string; actor: string; createdAt: string }[];
  payment: { label: string; status: string } | null; user: { id: string; name: string; email: string } | null; next: { value: string; label: string }[];
}

function OrderDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const { run, busy } = useAdminAction();
  const [note, setNote] = useState("");
  const q = useQuery({ queryKey: ["admin-order", id], queryFn: () => api<Detail>(`/api/admin/orders/${id}`) });
  const o = q.data;
  const change = async (status: string) => {
    if ((status === "CANCELLED" || status === "REFUNDED_SIMULATED") && !confirm(`Mark as ${status.replace(/_/g, " ").toLowerCase()}? Stock is returned; no money moves.`)) return;
    if (await run(`/api/admin/orders/${id}`, { method: "PATCH", json: { status, note: note || undefined } }, "Status updated — customer notified")) {
      setNote("");
      qc.invalidateQueries({ queryKey: ["admin-order", id] });
    }
  };
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Order details" className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col overflow-y-auto border-l border-line bg-bg-2 p-6" data-lenis-prevent>
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-ink-2">Demo order</p>
            <h2 className="font-mono text-2xl font-bold">{o?.number ?? "…"}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-surface"><X className="h-5 w-5" /></button>
        </div>
        {!o ? <div className="skeleton mt-6 h-64 rounded-xl" /> : (
          <div className="mt-5 space-y-5 text-[13px]">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={tone(o.status)}>{o.statusLabel}</Pill>
              {o.isSeeded && <Pill tone="warn">seeded example</Pill>}
              <a href={`/api/receipt/${o.id}`} target="_blank" className={`${aGhost} ml-auto h-8`}><FileText className="h-4 w-4" /> Receipt</a>
              <a href={`/api/receipt/${o.id}?download=1`} className={`${aGhost} h-8`}><Download className="h-4 w-4" /></a>
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="font-mono text-[10px] uppercase tracking-widest text-ink-2">Update status</p>
              {o.next.length === 0 ? <p className="mt-2 text-ink-2">Final state — no further transitions.</p> : (
                <>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note shown to the customer" className={`${aInput} mt-2`} />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {o.next.map((n) => <button key={n.value} disabled={busy} onClick={() => change(n.value)} className={n.value === "CANCELLED" || n.value === "REFUNDED_SIMULATED" ? `${aGhost} text-danger` : aPrimary}>{n.label}</button>)}
                  </div>
                </>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line p-3">
                <p className="font-mono text-[10px] uppercase tracking-widest text-ink-2">Customer (fictional)</p>
                <p className="mt-1 font-semibold">{o.customerName}</p>
                <p className="text-ink-2">{o.customerEmail}<br />{o.customerPhone}<br />{o.addressLine}, {o.city}, {o.country} {o.postalCode}</p>
                <p className="mt-1 text-[11.5px]">{o.user ? `Account: ${o.user.name}` : "Guest checkout"}</p>
              </div>
              <div className="rounded-xl border border-line p-3">
                <p className="font-mono text-[10px] uppercase tracking-widest text-ink-2">Totals</p>
                <p className="mt-1 flex justify-between"><span>Subtotal</span><span>{usd(o.subtotal)}</span></p>
                <p className="flex justify-between"><span>Promo {o.promoCode}</span><span>−{usd(o.discountTotal)}</span></p>
                <p className="flex justify-between"><span>Shipping ({o.deliveryMethod.toLowerCase()})</span><span>{usd(o.shippingTotal)}</span></p>
                <p className="mt-1 flex justify-between border-t border-line pt-1 font-bold"><span>Total</span><span>{usd(o.total)}</span></p>
                <p className="mt-1 text-[11px] text-ink-2">{o.payment?.label}</p>
              </div>
            </div>
            <ul className="divide-y divide-line rounded-xl border border-line px-3">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-2 py-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.thumbnail} alt="" className="h-9 w-9 rounded-md bg-surface object-contain" />
                  <span className="min-w-0 flex-1 truncate">{i.title}</span>
                  <span className="text-ink-2">{i.quantity} × {usd(i.unitPrice)}</span>
                </li>
              ))}
            </ul>
            <div>
              <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-ink-2">Timeline</p>
              <ol className="relative ml-1.5 space-y-3 border-l border-line pl-4">
                {o.history.map((h) => (
                  <li key={h.id}>
                    <span className="absolute -left-[5px] mt-1 h-2.5 w-2.5 rounded-full bg-blue" />
                    <p className="font-semibold">{h.status.replace(/_/g, " ").toLowerCase()}</p>
                    <p className="text-ink-2">{h.note} · {h.actor} · {new Date(h.createdAt).toLocaleString()}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
