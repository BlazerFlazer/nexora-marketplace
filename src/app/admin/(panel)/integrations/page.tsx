import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { ensureProviders } from "@/lib/catalog/sync";
import { PageHead } from "@/components/admin/ui";
import { IntegrationsClient } from "@/components/admin/integrations-client";

export const metadata = { title: "Integrations" };

export default async function AdminIntegrations() {
  await pageAdmin("integrations.manage");
  await ensureProviders(db);
  const [providers, logs] = await Promise.all([
    db.aPIProvider.findMany({ orderBy: { id: "asc" } }),
    db.synchronizationLog.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
  ]);
  return (
    <div>
      <PageHead
        title="API management"
        sub="Endpoints are fixed in server code (SSRF allow-list) — admins can enable, schedule and trigger syncs but cannot point the server at arbitrary URLs. Imported data is sample data, not a verified merchant inventory."
      />
      <IntegrationsClient
        providers={providers.map((p) => ({ ...p, lastSuccessAt: p.lastSuccessAt?.toISOString() ?? null, lastAttemptAt: p.lastAttemptAt?.toISOString() ?? null }))}
        logs={logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }))}
        cronConfigured={!!process.env.CRON_SECRET}
      />
    </div>
  );
}
