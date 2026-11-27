"use client";
import { useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { aDanger, aGhost, aInput, aPrimary, ALabel, AToggle, Panel, Pill, useAdminAction, usd } from "./ui";

interface Promo { id: string; code: string; description: string; type: "PERCENT" | "FIXED" | "FREE_SHIPPING"; value: number; startsAt: string; expiresAt: string | null; usageLimit: number | null; usedCount: number; minOrderAmount: number; categorySlugs: string[]; enabled: boolean }
interface Banner { id: string; message: string; href: string | null; tone: string; active: boolean; startsAt: string | null; endsAt: string | null; sortOrder: number }

const d = (iso: string | null) => (iso ? iso.slice(0, 10) : "");
const blankPromo = (): Omit<Promo, "id" | "usedCount"> => ({ code: "", description: "", type: "PERCENT", value: 10, startsAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), usageLimit: null, minOrderAmount: 0, categorySlugs: [], enabled: true });

export function PromoManager({ promos, banners, categories }: { promos: Promo[]; banners: Banner[]; categories: { slug: string; name: string }[] }) {
  const { run, busy } = useAdminAction();
  const [edit, setEdit] = useState<(Omit<Promo, "id" | "usedCount"> & { id?: string }) | null>(null);
  const [banner, setBanner] = useState<(Omit<Banner, "id"> & { id?: string }) | null>(null);
  const [now] = useState(() => Date.now());

  const status = (p: Promo) => {
    if (!p.enabled) return <Pill>disabled</Pill>;
    if (new Date(p.startsAt).getTime() > now) return <Pill tone="blue">scheduled</Pill>;
    if (p.expiresAt && new Date(p.expiresAt).getTime() < now) return <Pill tone="danger">expired</Pill>;
    if (p.usageLimit !== null && p.usedCount >= p.usageLimit) return <Pill tone="warn">limit reached</Pill>;
    return <Pill tone="mint">live</Pill>;
  };

  const savePromo = async () => {
    if (!edit) return;
    const { id, ...rest } = edit;
    const json = { ...rest, startsAt: d(rest.startsAt), expiresAt: rest.expiresAt ? d(rest.expiresAt) : null };
    const ok = id ? await run(`/api/admin/promotions/${id}`, { method: "PUT", json }, "Promo saved") : await run("/api/admin/promotions", { method: "POST", json }, "Promo created");
    if (ok) setEdit(null);
  };
  const saveBanner = async () => {
    if (!banner) return;
    const { id, ...rest } = banner;
    const json = { ...rest, href: rest.href || null, startsAt: rest.startsAt ? d(rest.startsAt) : null, endsAt: rest.endsAt ? d(rest.endsAt) : null };
    const ok = id ? await run(`/api/admin/banners/${id}`, { method: "PUT", json }, "Banner saved") : await run("/api/admin/banners", { method: "POST", json }, "Banner created");
    if (ok) setBanner(null);
  };

  return (
    <div className="space-y-6">
      <Panel title="Promo codes" actions={<button onClick={() => setEdit(blankPromo())} className={aPrimary}><Plus className="h-4 w-4" /> New code</button>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead className="text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><tr><th className="py-2">Code</th><th>Benefit</th><th>Conditions</th><th>Window</th><th className="text-right">Usage</th><th>Status</th><th /></tr></thead>
            <tbody>
              {promos.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="py-2.5 font-mono font-bold">{p.code}<span className="block font-sans text-[11px] font-normal text-ink-2">{p.description}</span></td>
                  <td>{p.type === "PERCENT" ? `${p.value}% off` : p.type === "FIXED" ? `${usd(p.value)} off` : "Free demo shipping"}</td>
                  <td className="text-[12px] text-ink-2">{p.minOrderAmount > 0 ? `min ${usd(p.minOrderAmount)}` : "no minimum"}{p.categorySlugs.length > 0 && <><br />{p.categorySlugs.join(", ")}</>}</td>
                  <td className="text-[12px] text-ink-2">{d(p.startsAt)} → {d(p.expiresAt) || "∞"}</td>
                  <td className="text-right tabular-nums">{p.usedCount}{p.usageLimit !== null && ` / ${p.usageLimit}`}</td>
                  <td>{status(p)}</td>
                  <td className="text-right">
                    <button onClick={() => setEdit(p)} className="rounded-md p-1.5 hover:bg-surface" aria-label={`Edit ${p.code}`}><Pencil className="h-4 w-4" /></button>
                    <button disabled={busy} onClick={() => confirm(`Delete ${p.code}? Codes with usage history are disabled instead.`) && run(`/api/admin/promotions/${p.id}`, { method: "DELETE" }, "Done")} className="rounded-md p-1.5 text-danger hover:bg-danger/10" aria-label={`Delete ${p.code}`}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {edit && (
        <Panel title={edit.id ? `Edit ${edit.code}` : "New promo code"} actions={<button onClick={() => setEdit(null)} aria-label="Close" className="rounded-md p-1.5 hover:bg-surface"><X className="h-4 w-4" /></button>}>
          <div className="grid gap-3 md:grid-cols-3">
            <ALabel label="Code"><input value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} className={`${aInput} font-mono uppercase`} /></ALabel>
            <ALabel label="Type">
              <select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as Promo["type"] })} className={aInput}>
                <option value="PERCENT">Percentage</option><option value="FIXED">Fixed amount</option><option value="FREE_SHIPPING">Free demo shipping</option>
              </select>
            </ALabel>
            <ALabel label={edit.type === "PERCENT" ? "Percent" : "Amount (USD)"}><input type="number" min={0} disabled={edit.type === "FREE_SHIPPING"} value={edit.value} onChange={(e) => setEdit({ ...edit, value: Number(e.target.value) })} className={aInput} /></ALabel>
            <ALabel label="Description"><input value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} className={aInput} /></ALabel>
            <ALabel label="Starts"><input type="date" value={d(edit.startsAt)} onChange={(e) => setEdit({ ...edit, startsAt: e.target.value })} className={aInput} /></ALabel>
            <ALabel label="Expires (optional)"><input type="date" value={d(edit.expiresAt)} onChange={(e) => setEdit({ ...edit, expiresAt: e.target.value || null })} className={aInput} /></ALabel>
            <ALabel label="Usage limit (blank = unlimited)"><input type="number" min={1} value={edit.usageLimit ?? ""} onChange={(e) => setEdit({ ...edit, usageLimit: e.target.value ? Number(e.target.value) : null })} className={aInput} /></ALabel>
            <ALabel label="Minimum order (USD)"><input type="number" min={0} value={edit.minOrderAmount} onChange={(e) => setEdit({ ...edit, minOrderAmount: Number(e.target.value) })} className={aInput} /></ALabel>
            <div className="flex items-end"><AToggle checked={edit.enabled} onChange={(x) => setEdit({ ...edit, enabled: x })} label="Enabled" /></div>
          </div>
          <p className="mb-2 mt-4 text-[12px] font-semibold text-ink-2">Applicable categories (none = whole cart)</p>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const on = edit.categorySlugs.includes(c.slug);
              return <button key={c.slug} onClick={() => setEdit({ ...edit, categorySlugs: on ? edit.categorySlugs.filter((x) => x !== c.slug) : [...edit.categorySlugs, c.slug] })} className={`rounded-md border px-2 py-1 text-[12px] font-semibold ${on ? "border-blue bg-blue/10 text-blue" : "border-line text-ink-2"}`}>{c.name}</button>;
            })}
          </div>
          <div className="mt-4 flex gap-2"><button disabled={busy} onClick={savePromo} className={aPrimary}>Save code</button><button onClick={() => setEdit(null)} className={aGhost}>Cancel</button></div>
        </Panel>
      )}

      <Panel title="Announcement banners & campaigns" actions={<button onClick={() => setBanner({ message: "", href: "/deals", tone: "violet", active: true, startsAt: null, endsAt: null, sortOrder: banners.length })} className={aPrimary}><Plus className="h-4 w-4" /> New banner</button>}>
        <ul className="space-y-2">
          {banners.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-[13px]">
              <span className={`h-2 w-2 rounded-full ${b.tone === "mint" ? "bg-mint" : b.tone === "blue" ? "bg-blue" : "bg-violet"}`} />
              <span className="min-w-0 flex-1">{b.message}<span className="block text-[11px] text-ink-2">{b.href ?? "no link"} · {b.startsAt ? d(b.startsAt) : "now"} → {b.endsAt ? d(b.endsAt) : "∞"}</span></span>
              {b.active ? <Pill tone="mint">active</Pill> : <Pill>off</Pill>}
              <button onClick={() => setBanner(b)} className="rounded-md p-1.5 hover:bg-surface" aria-label="Edit banner"><Pencil className="h-4 w-4" /></button>
              <button disabled={busy} onClick={() => confirm("Delete banner?") && run(`/api/admin/banners/${b.id}`, { method: "DELETE" }, "Banner deleted")} className={aDanger + " h-8"} aria-label="Delete banner"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        {banner && (
          <div className="mt-4 grid gap-3 rounded-xl border border-blue/30 p-3 md:grid-cols-3">
            <div className="md:col-span-3"><ALabel label="Message"><input value={banner.message} onChange={(e) => setBanner({ ...banner, message: e.target.value })} className={aInput} /></ALabel></div>
            <ALabel label="Link (internal path)"><input value={banner.href ?? ""} onChange={(e) => setBanner({ ...banner, href: e.target.value })} className={aInput} /></ALabel>
            <ALabel label="Tone"><select value={banner.tone} onChange={(e) => setBanner({ ...banner, tone: e.target.value })} className={aInput}><option value="violet">Violet</option><option value="mint">Mint</option><option value="blue">Blue</option></select></ALabel>
            <ALabel label="Order"><input type="number" value={banner.sortOrder} onChange={(e) => setBanner({ ...banner, sortOrder: Number(e.target.value) })} className={aInput} /></ALabel>
            <ALabel label="Starts (limited-time campaign)"><input type="date" value={d(banner.startsAt)} onChange={(e) => setBanner({ ...banner, startsAt: e.target.value || null })} className={aInput} /></ALabel>
            <ALabel label="Ends"><input type="date" value={d(banner.endsAt)} onChange={(e) => setBanner({ ...banner, endsAt: e.target.value || null })} className={aInput} /></ALabel>
            <div className="flex items-end gap-2"><AToggle checked={banner.active} onChange={(x) => setBanner({ ...banner, active: x })} label="Active" /></div>
            <div className="flex gap-2 md:col-span-3"><button disabled={busy} onClick={saveBanner} className={aPrimary}>Save banner</button><button onClick={() => setBanner(null)} className={aGhost}>Cancel</button></div>
          </div>
        )}
      </Panel>
    </div>
  );
}
