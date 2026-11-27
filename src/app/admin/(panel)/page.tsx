import { pageAdmin } from "@/lib/auth/session";
import { Dashboard } from "@/components/admin/dashboard";

export default async function AdminHome() {
  await pageAdmin("analytics.view");
  return <Dashboard variant="overview" />;
}
