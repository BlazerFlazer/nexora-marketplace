"use client";
import { useState } from "react";
import { aInput, aPrimary, ALabel, AToggle, useAdminAction } from "./ui";

interface Cat { id: string; slug: string; name: string; description: string; accent: string; featured: boolean; sortOrder: number; image: string | null; count: number }

export function CategoryEditor({ c }: { c: Cat }) {
  const { run, busy } = useAdminAction();
  const [v, setV] = useState(c);
  const dirty = JSON.stringify(v) !== JSON.stringify(c);
  return (
    <div className="rounded-2xl border border-line bg-bg-2 p-4">
      <div className="mb-3 flex items-center gap-3">
        <span className="h-8 w-8 rounded-lg" style={{ background: v.accent }} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{v.name}</p>
          <p className="font-mono text-[11px] text-ink-2">/{c.slug} · {c.count} products</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {v.image && <img src={v.image} alt="" className="h-10 w-10 rounded-lg bg-surface object-contain" />}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ALabel label="Name"><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={aInput} /></ALabel>
        <div className="grid grid-cols-2 gap-3">
          <ALabel label="Accent"><input type="color" value={v.accent} onChange={(e) => setV({ ...v, accent: e.target.value })} className={`${aInput} p-1`} /></ALabel>
          <ALabel label="Order"><input type="number" min={0} max={100} value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: Number(e.target.value) })} className={aInput} /></ALabel>
        </div>
        <ALabel label="Description"><input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} className={aInput} /></ALabel>
        <ALabel label="Image URL"><input value={v.image ?? ""} onChange={(e) => setV({ ...v, image: e.target.value || null })} className={aInput} /></ALabel>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <AToggle checked={v.featured} onChange={(x) => setV({ ...v, featured: x })} label="Featured" />
        <button disabled={!dirty || busy} onClick={() => run(`/api/admin/categories/${c.id}`, { method: "PATCH", json: { name: v.name, description: v.description, accent: v.accent, featured: v.featured, sortOrder: v.sortOrder, image: v.image } }, "Category saved")} className={aPrimary}>Save</button>
      </div>
    </div>
  );
}
