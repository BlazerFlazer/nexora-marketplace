"use client";
import { useState } from "react";
import { aInput, aPrimary, ALabel, AToggle, useAdminAction } from "./ui";

export function AchievementEditor({ a }: { a: { id: string; key: string; name: string; description: string; xp: number; hidden: boolean; holders: number } }) {
  const { run, busy } = useAdminAction();
  const [v, setV] = useState(a);
  const dirty = v.name !== a.name || v.description !== a.description || v.xp !== a.xp || v.hidden !== a.hidden;
  return (
    <div className="rounded-2xl border border-line bg-bg-2 p-4">
      <p className="mb-3 font-mono text-[11px] text-ink-2">{a.key} · {a.holders} holders</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
        <ALabel label="Name"><input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={aInput} /></ALabel>
        <ALabel label="XP"><input type="number" min={0} max={1000} value={v.xp} onChange={(e) => setV({ ...v, xp: Number(e.target.value) })} className={aInput} /></ALabel>
      </div>
      <div className="mt-3"><ALabel label="Description"><input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} className={aInput} /></ALabel></div>
      <div className="mt-3 flex items-center justify-between">
        <AToggle checked={v.hidden} onChange={(x) => setV({ ...v, hidden: x })} label="Hidden until unlocked" />
        <button disabled={!dirty || busy} onClick={() => run(`/api/admin/achievements/${a.id}`, { method: "PATCH", json: { name: v.name, description: v.description, xp: v.xp, hidden: v.hidden } }, "Saved")} className={aPrimary}>Save</button>
      </div>
    </div>
  );
}
