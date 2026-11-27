import Link from "next/link";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Audit log" };

export default async function AdminLogs(props: PageProps<"/admin/logs">) {
  await pageAdmin("logs.view");
  const sp = await props.searchParams;
  const action = typeof sp.action === "string" ? sp.action.slice(0, 60) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const per = 50;
  const where = action ? { action: { startsWith: action } } : {};
  const [rows, total, kinds] = await Promise.all([
    db.adminAuditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * per, take: per, include: { actor: { select: { name: true, email: true } } } }),
    db.adminAuditLog.count({ where }),
    db.adminAuditLog.groupBy({ by: ["action"], _count: true, orderBy: { action: "asc" } }),
  ]);
  const prefixes = [...new Set(kinds.map((k) => k.action.split(".")[0]!))];
  return (
    <div>
      <PageHead title="Audit log" sub="Every privileged action and every admin sign-in attempt, with actor, target and IP. Entries are append-only from the application." />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Link href="/admin/logs" className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold ${!action ? "border-blue text-blue" : "border-line"}`}>All</Link>
        {prefixes.map((p) => <Link key={p} href={`/admin/logs?action=${p}`} className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold ${action === p ? "border-blue text-blue" : "border-line"}`}>{p}</Link>)}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[820px] text-[12.5px]">
          <thead className="bg-bg-2 text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><tr><th className="p-3">Time</th><th>Action</th><th>Actor</th><th>Target</th><th>IP</th><th className="p-3">Details</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap p-3 text-ink-2">{r.createdAt.toLocaleString()}</td>
                <td className="py-3 font-mono text-blue">{r.action}</td>
                <td className="py-3">{r.actor?.name ?? <span className="text-ink-2">anonymous</span>}</td>
                <td className="max-w-[160px] truncate py-3 font-mono text-[11px]">{r.target ?? "—"}</td>
                <td className="py-3 font-mono text-[11px] text-ink-2">{r.ip ?? "—"}</td>
                <td className="max-w-[320px] p-3"><code className="block truncate text-[11px] text-ink-2" title={JSON.stringify(r.meta)}>{r.meta ? JSON.stringify(r.meta) : ""}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex justify-end gap-2 text-[12px]">
        {page > 1 && <Link href={`/admin/logs?action=${action}&page=${page - 1}`} className="rounded-lg border border-line px-3 py-1.5">Previous</Link>}
        <span className="px-2 py-1.5 text-ink-2">{total} entries · page {page}</span>
        {page * per < total && <Link href={`/admin/logs?action=${action}&page=${page + 1}`} className="rounded-lg border border-line px-3 py-1.5">Next</Link>}
      </div>
    </div>
  );
}
