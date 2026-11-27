"use client";
import { useState } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { aGhost, aInput, aPrimary, useAdminAction } from "./ui";

export function BrandManager({ brands }: { brands: { id: string; name: string; slug: string; count: number }[] }) {
  const { run, busy } = useAdminAction();
  const [name, setName] = useState("");
  const [filter, setFilter] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const shown = brands.filter((b) => b.name.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run("/api/admin/brands", { method: "POST", json: { name } }, "Brand created")) setName(""); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New brand name" className={`${aInput} w-56`} aria-label="New brand name" />
          <button disabled={!name.trim() || busy} className={aPrimary}><Plus className="h-4 w-4" /> Add</button>
        </form>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter…" className={`${aInput} ml-auto w-56`} aria-label="Filter brands" />
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((b) => {
          const val = edits[b.id] ?? b.name;
          return (
            <div key={b.id} className="flex items-center gap-2 rounded-xl border border-line bg-bg-2 p-2">
              <input value={val} onChange={(e) => setEdits({ ...edits, [b.id]: e.target.value })} className={`${aInput} h-9`} aria-label={`Rename ${b.name}`} />
              <span className="shrink-0 text-[11px] text-ink-2">{b.count}</span>
              {val !== b.name && <button disabled={busy} onClick={() => run(`/api/admin/brands/${b.id}`, { method: "PATCH", json: { name: val } }, "Renamed")} className={`${aGhost} h-9 px-2`} aria-label="Save"><Check className="h-4 w-4" /></button>}
              <button disabled={busy || b.count > 0} title={b.count > 0 ? "In use" : "Delete"} onClick={() => run(`/api/admin/brands/${b.id}`, { method: "DELETE" }, "Brand deleted")} className="rounded-md p-2 text-danger hover:bg-danger/10 disabled:opacity-30" aria-label={`Delete ${b.name}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
