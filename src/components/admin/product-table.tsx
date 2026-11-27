"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, ExternalLink, Pencil, Trash2, Star, EyeOff, Lock } from "lucide-react";
import { aDanger, aGhost, aInput, Pill, useAdminAction, usd } from "./ui";
import { cn } from "@/lib/utils";

interface Row {
  id: string; slug: string; title: string; thumbnail: string; price: number; discountPercent: number; stock: number; status: string; visible: boolean;
  featured: boolean; source: string; overriddenFields: string[]; category: string; brand: string | null;
}

export function ProductTable({ rows, total, page, per, categories, filters }: { rows: Row[]; total: number; page: number; per: number; categories: { slug: string; name: string }[]; filters: { q: string; status: string; source: string; category: string } }) {
  const router = useRouter();
  const { run, busy } = useAdminAction();
  const [sel, setSel] = useState<string[]>([]);
  const [q, setQ] = useState(filters.q);
  const [disc, setDisc] = useState(10);
  const pages = Math.max(1, Math.ceil(total / per));

  const nav = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...filters, ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    router.push(`/admin/products?${p.toString()}`);
    setSel([]);
  };
  const bulk = async (action: string, value?: number) => {
    if (action === "delete" && !confirm(`Permanently delete ${sel.length} product(s)? Past demo orders keep their snapshots.`)) return;
    const r = await run<{ count: number }>("/api/admin/products/bulk", { method: "POST", json: { ids: sel, action, value } }, `Bulk ${action} applied`);
    if (r) setSel([]);
  };
  const all = rows.length > 0 && sel.length === rows.length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form onSubmit={(e) => { e.preventDefault(); nav({ q, page: "" }); }} className="w-full max-w-xs">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, SKU, brand…" className={aInput} aria-label="Search products" />
        </form>
        <select value={filters.status} onChange={(e) => nav({ status: e.target.value, page: "" })} className={`${aInput} w-auto`} aria-label="Status">
          <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option>
        </select>
        <select value={filters.source} onChange={(e) => nav({ source: e.target.value, page: "" })} className={`${aInput} w-auto`} aria-label="Source">
          <option value="">All sources</option><option value="imported">Imported</option><option value="manual">Manual</option>
        </select>
        <select value={filters.category} onChange={(e) => nav({ category: e.target.value, page: "" })} className={`${aInput} w-auto`} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <span className="ml-auto text-[12px] text-ink-2">{total} products</span>
      </div>

      {sel.length > 0 && (
        <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-blue/40 bg-blue/10 p-2 text-[12px] backdrop-blur">
          <span className="px-2 font-semibold">{sel.length} selected</span>
          {[["activate", "Activate"], ["draft", "Draft"], ["archive", "Archive"], ["show", "Show"], ["hide", "Hide"], ["feature", "Feature"], ["unfeature", "Unfeature"]].map(([a, l]) => (
            <button key={a} disabled={busy} onClick={() => bulk(a!)} className={aGhost}>{l}</button>
          ))}
          <span className="flex items-center gap-1">
            <input type="number" min={0} max={90} value={disc} onChange={(e) => setDisc(Number(e.target.value))} className={`${aInput} h-9 w-16`} aria-label="Discount percent" />
            <button disabled={busy} onClick={() => bulk("discount", disc)} className={aGhost}>Set % off</button>
          </span>
          <button disabled={busy} onClick={() => bulk("delete")} className={aDanger}>Delete</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[900px] text-[13px]">
          <thead className="bg-bg-2 text-left font-mono text-[10px] uppercase tracking-widest text-ink-2">
            <tr>
              <th className="w-10 p-3"><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setSel(all ? [] : rows.map((r) => r.id))} className="accent-[var(--blue)]" /></th>
              <th className="p-3">Product</th><th>Source</th><th>Status</th><th className="text-right">Price</th><th className="text-right">Stock</th><th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={cn("border-t border-line", sel.includes(r.id) && "bg-blue/5")}>
                <td className="p-3"><input type="checkbox" aria-label={`Select ${r.title}`} checked={sel.includes(r.id)} onChange={() => setSel((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} className="accent-[var(--blue)]" /></td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.thumbnail} alt="" className="h-10 w-10 rounded-lg bg-surface object-contain" />
                    <div className="min-w-0">
                      <Link href={`/admin/products/${r.id}`} className="block max-w-[340px] truncate font-semibold hover:text-blue">{r.title}</Link>
                      <span className="text-[11.5px] text-ink-2">{r.category}{r.brand ? ` · ${r.brand}` : ""}</span>
                    </div>
                  </div>
                </td>
                <td>
                  {r.source === "MANUAL" ? <Pill tone="violet">manual</Pill> : <Pill tone="blue">{r.source.toLowerCase()}</Pill>}
                  {r.overriddenFields.length > 0 && <span className="ml-1 inline-flex items-center gap-0.5 text-[10.5px] text-warn" title={`Locked: ${r.overriddenFields.join(", ")}`}><Lock className="h-3 w-3" />{r.overriddenFields.length}</span>}
                </td>
                <td>
                  <div className="flex items-center gap-1">
                    <Pill tone={r.status === "ACTIVE" ? "mint" : r.status === "DRAFT" ? "warn" : "neutral"}>{r.status.toLowerCase()}</Pill>
                    {!r.visible && <EyeOff className="h-3.5 w-3.5 text-ink-2" aria-label="Hidden" />}
                    {r.featured && <Star className="h-3.5 w-3.5 fill-warn text-warn" aria-label="Featured" />}
                  </div>
                </td>
                <td className="text-right tabular-nums">{usd(r.price)}{r.discountPercent > 0 && <span className="block text-[11px] text-mint">−{r.discountPercent}%</span>}</td>
                <td className={cn("text-right tabular-nums", r.stock === 0 && "text-danger")}>{r.stock}</td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <Link href={`/admin/products/${r.id}`} className="rounded-md p-1.5 hover:bg-surface" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                    <a href={`/product/${r.slug}`} target="_blank" className="rounded-md p-1.5 hover:bg-surface" aria-label="Preview"><ExternalLink className="h-4 w-4" /></a>
                    <button disabled={busy} onClick={async () => { const c = await run<{ id: string }>(`/api/admin/products/${r.id}/duplicate`, { method: "POST" }, "Duplicated as draft"); if (c) router.push(`/admin/products/${c.id}`); }} className="rounded-md p-1.5 hover:bg-surface" aria-label="Duplicate"><Copy className="h-4 w-4" /></button>
                    <button disabled={busy} onClick={() => confirm(`Delete “${r.title}” permanently?`) && run(`/api/admin/products/${r.id}`, { method: "DELETE" }, "Deleted")} className="rounded-md p-1.5 text-danger hover:bg-danger/10" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-ink-2">No products match.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-[12px]">
        <button disabled={page <= 1} onClick={() => nav({ page: String(page - 1) })} className={aGhost}>Previous</button>
        <span className="text-ink-2">Page {page} / {pages}</span>
        <button disabled={page >= pages} onClick={() => nav({ page: String(page + 1) })} className={aGhost}>Next</button>
      </div>
    </div>
  );
}
