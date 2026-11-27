import { pageAdmin } from "@/lib/auth/session";
import { Dashboard } from "@/components/admin/dashboard";

export const metadata = { title: "Analytics" };

export default async function AdminAnalytics() {
  await pageAdmin("analytics.view");
  return <Dashboard variant="analytics" />;
}
