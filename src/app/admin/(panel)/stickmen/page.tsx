import { pageAdmin } from "@/lib/auth/session";
import { getStickmanSettings } from "@/lib/config/site";
import { PageHead } from "@/components/admin/ui";
import { StickmanControl } from "@/components/admin/stickman-control";

export const metadata = { title: "Living World Control" };

export default async function AdminStickmen() {
  await pageAdmin("content.manage");
  const settings = await getStickmanSettings();
  return (
    <div>
      <PageHead title="Living World Control" sub="Tune the NEXORA Living Stickmen. Move your cursor near the test buttons to watch the behaviour engine respond, then save to apply it storewide." />
      <StickmanControl initial={settings} />
    </div>
  );
}
