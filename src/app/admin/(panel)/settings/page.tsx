import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { can, PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS, type RoleKey } from "@/lib/auth/permissions";
import { RatesSchema, CONFIG_DEFAULTS } from "@/lib/config/schema";
import { PageHead, Panel } from "@/components/admin/ui";
import { AdminSettingsClient } from "@/components/admin/settings-client";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  const admin = await pageAdmin();
  const [row, sessions] = await Promise.all([
    db.siteConfiguration.findUnique({ where: { key: "rates" } }),
    db.session.count({ where: { userId: admin.id, scope: "admin" } }),
  ]);
  const rates = RatesSchema.safeParse(row?.value).data ?? CONFIG_DEFAULTS.rates;
  return (
    <div className="space-y-4">
      <PageHead title="Settings" sub="Your security, demonstration exchange rates and the role-permission matrix." />
      <AdminSettingsClient rates={rates} canRates={can(admin.role, "settings.manage")} sessions={sessions} />
      <Panel title="Role permissions (enforced server-side)">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[12px]">
            <thead><tr className="text-left font-mono text-[10px] uppercase tracking-widest text-ink-2"><th className="py-2">Permission</th>{(Object.keys(ROLE_LABELS) as RoleKey[]).map((r) => <th key={r} className="text-center">{ROLE_LABELS[r]}</th>)}</tr></thead>
            <tbody>
              {Object.entries(PERMISSIONS).map(([k, label]) => (
                <tr key={k} className="border-t border-line">
                  <td className="py-2"><span className="font-mono text-blue">{k}</span><span className="block text-ink-2">{label}</span></td>
                  {(Object.keys(ROLE_LABELS) as RoleKey[]).map((r) => <td key={r} className="text-center">{ROLE_PERMISSIONS[r].includes(k as never) ? "●" : <span className="text-ink-2/40">—</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11.5px] text-ink-2">Only a Super Admin can grant or revoke Super Admin; Administrators manage every other role. Demo mode cannot be disabled from the panel.</p>
      </Panel>
    </div>
  );
}
