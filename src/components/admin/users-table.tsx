"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api } from "@/hooks/use-shop";
import { aDanger, aGhost, aInput, aPrimary, Pill, useAdminAction, usd } from "./ui";
import { levelFor } from "@/lib/xp";

interface U { id: string; name: string; email: string; status: string; xp: number; createdAt: string; lastLoginAt: string | null; isSeeded: boolean; role: string; orders: number }

export function UsersTable(props: { users: U[]; q: string; role: string; me: string; canManage: boolean; canRoles: boolean; isSuper: boolean; roleLabels: Record<string, string>; achievements: { key: string; name: string }[] }) {
  const router = useRouter();
  const [q, setQ] = useState(props.q);
  const [open, setOpen] = useState<string | null>(null);
  const nav = (p: Record<string, string>) => {
    const s = new URLSearchParams({ q: props.q, role: props.role, ...p });
    for (const [k, v] of [...s.entries()]) if (!v) s.delete(k);
    router.push(`/admin/users?${s}`);
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); nav({ q }); }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" className={`${aInput} w-72`} aria-label="Search users" /></form>
        <select value={props.role} onChange={(e) => nav({ role: e.target.value })} className={`${aInput} w-auto`} aria-label="Role">
          <option value="">All roles</option>
          {Object.entries(props.roleLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead className="bg-bg-2 text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><tr><th className="p-3">User</th><th>Role</th><th>Status</th><th className="text-right">Orders</th><th className="text-right">XP</th><th className="p-3 text-right">Registered</th></tr></thead>
          <tbody>
            {props.users.map((u) => (
              <tr key={u.id} onClick={() => setOpen(u.id)} className="cursor-pointer border-t border-line hover:bg-surface">
                <td className="p-3"><span className="font-semibold">{u.name}</span> {u.isSeeded && <Pill tone="warn">seed</Pill>} {u.id === props.me && <Pill tone="blue">you</Pill>}<span className="block text-[11.5px] text-ink-2">{u.email}</span></td>
                <td><Pill tone={u.role === "CUSTOMER" ? "neutral" : "violet"}>{props.roleLabels[u.role]}</Pill></td>
                <td><Pill tone={u.status === "ACTIVE" ? "mint" : "danger"}>{u.status.toLowerCase()}</Pill></td>
                <td className="text-right tabular-nums">{u.orders}</td>
                <td className="text-right tabular-nums">{u.xp} <span className="text-ink-2">L{levelFor(u.xp)}</span></td>
                <td className="p-3 text-right text-[12px] text-ink-2">{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <UserDrawer id={open} onClose={() => setOpen(null)} {...props} />}
    </div>
  );
}

interface Detail {
  id: string; name: string; email: string; status: string; xp: number; createdAt: string; lastLoginAt: string | null; isSeeded: boolean; locale: string; currency: string;
  role: { key: string; name: string }; orders: { id: string; number: string; total: string; status: string; createdAt: string }[];
  achievements: { unlockedAt: string; achievement: { key: string; name: string } }[]; xpEvents: { kind: string; ref: string; amount: number; createdAt: string }[];
  analytics: { type: string; createdAt: string; category: string | null }[]; _count: { sessions: number };
}

function UserDrawer({ id, onClose, me, canManage, canRoles, isSuper, roleLabels, achievements }: { id: string; onClose: () => void; me: string; canManage: boolean; canRoles: boolean; isSuper: boolean; roleLabels: Record<string, string>; achievements: { key: string; name: string }[] }) {
  const qc = useQueryClient();
  const { run, busy } = useAdminAction();
  const q = useQuery({ queryKey: ["admin-user", id], queryFn: () => api<Detail>(`/api/admin/users/${id}`) });
  const [delta, setDelta] = useState(50);
  const [reason, setReason] = useState("Community reward");
  const u = q.data;
  const act = async (json: object, msg: string) => {
    if (await run(`/api/admin/users/${id}`, { method: "PATCH", json }, msg)) qc.invalidateQueries({ queryKey: ["admin-user", id] });
  };
  const owned = new Set(u?.achievements.map((a) => a.achievement.key));

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="User details" className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto border-l border-line bg-bg-2 p-6" data-lenis-prevent>
        <div className="flex items-start justify-between">
          <div><h2 className="font-display text-2xl font-semibold">{u?.name ?? "…"}</h2><p className="text-[13px] text-ink-2">{u?.email}</p></div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-surface"><X className="h-5 w-5" /></button>
        </div>
        {!u ? <div className="skeleton mt-6 h-72 rounded-xl" /> : (
          <div className="mt-5 space-y-4 text-[13px]">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-line p-3"><p className="text-[11px] text-ink-2">Registered</p><p className="font-semibold">{new Date(u.createdAt).toLocaleDateString()}</p></div>
              <div className="rounded-xl border border-line p-3"><p className="text-[11px] text-ink-2">Last login</p><p className="font-semibold">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : "—"}</p></div>
              <div className="rounded-xl border border-line p-3"><p className="text-[11px] text-ink-2">Sessions</p><p className="font-semibold">{u._count.sessions}</p></div>
            </div>

            <div className="rounded-xl border border-line p-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-ink-2">Account</p>
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={u.status === "ACTIVE" ? "mint" : "danger"}>{u.status.toLowerCase()}</Pill>
                {canManage && u.id !== me && (u.status === "ACTIVE"
                  ? <button disabled={busy} onClick={() => confirm("Suspend this account? All its sessions end immediately.") && act({ action: "status", status: "SUSPENDED" }, "Account suspended")} className={aDanger}>Suspend</button>
                  : <button disabled={busy} onClick={() => act({ action: "status", status: "ACTIVE" }, "Account restored")} className={aPrimary}>Restore</button>)}
                {canRoles && (
                  <select
                    aria-label="Role"
                    disabled={busy || u.isSeeded}
                    value={u.role.key}
                    onChange={(e) => confirm(`Change role to ${roleLabels[e.target.value]}?`) && act({ action: "role", role: e.target.value }, "Role updated")}
                    className={`${aInput} ml-auto w-auto`}
                  >
                    {Object.entries(roleLabels).filter(([k]) => isSuper || k !== "SUPER_ADMIN" || u.role.key === "SUPER_ADMIN").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                )}
              </div>
            </div>

            {canManage && (
              <div className="rounded-xl border border-line p-3">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-ink-2">XP ({u.xp}) — no monetary value</p>
                <div className="flex flex-wrap gap-2">
                  <input type="number" value={delta} onChange={(e) => setDelta(Number(e.target.value))} className={`${aInput} w-24`} aria-label="XP delta" />
                  <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${aInput} flex-1`} aria-label="Reason" />
                  <button disabled={busy || !delta || reason.length < 2} onClick={() => act({ action: "xp", delta, reason }, "XP adjusted")} className={aGhost}>Apply</button>
                </div>
                <p className="mb-2 mt-4 font-mono text-[10px] uppercase tracking-widest text-ink-2">Achievements</p>
                <div className="flex flex-wrap gap-1.5">
                  {achievements.map((a) => (
                    <button key={a.key} disabled={busy} onClick={() => act({ action: "achievement", key: a.key, grant: !owned.has(a.key) }, owned.has(a.key) ? "Revoked" : "Granted")} className={`rounded-md border px-2 py-1 text-[11.5px] font-semibold ${owned.has(a.key) ? "border-mint/40 bg-mint/10 text-mint" : "border-line text-ink-2 hover:text-ink"}`}>
                      {owned.has(a.key) ? "✓ " : "+ "}{a.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-line p-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-ink-2">Order history</p>
              {u.orders.length === 0 ? <p className="text-ink-2">No orders.</p> : (
                <ul className="divide-y divide-line">{u.orders.map((o) => <li key={o.id} className="flex justify-between py-1.5"><span className="font-mono">{o.number}</span><span className="text-ink-2">{o.status.toLowerCase()}</span><span>{usd(o.total)}</span></li>)}</ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-ink-2">Activity log</p>
              <ul className="space-y-1 text-[12px]">
                {u.analytics.map((a, i) => <li key={i} className="flex justify-between"><span className="font-mono text-blue">{a.type}</span><span className="text-ink-2">{a.category ?? ""} {new Date(a.createdAt).toLocaleString()}</span></li>)}
                {u.xpEvents.slice(0, 8).map((e, i) => <li key={`x${i}`} className="flex justify-between"><span className="font-mono text-mint">xp:{e.kind}</span><span className="text-ink-2">+{e.amount} · {new Date(e.createdAt).toLocaleString()}</span></li>)}
                {u.analytics.length === 0 && u.xpEvents.length === 0 && <li className="text-ink-2">No recorded activity.</li>}
              </ul>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
