import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { BrandingSchema, FooterSchema, CONFIG_DEFAULTS } from "@/lib/config/schema";
import { PageHead } from "@/components/admin/ui";
import { AppearanceEditor } from "@/components/admin/appearance-editor";

export const metadata = { title: "Appearance" };

export default async function AdminAppearance() {
  await pageAdmin("content.manage");
  const rows = await db.siteConfiguration.findMany({ where: { key: { in: ["branding", "footer"] } } });
  const get = (k: string) => rows.find((r) => r.key === k);
  const b = get("branding"), f = get("footer");
  return (
    <div>
      <PageHead title="Appearance" sub="Marketplace name, logo mark, slogan, brand colours, theme defaults, button style and footer content." />
      <AppearanceEditor
        branding={{ published: BrandingSchema.safeParse(b?.value).data ?? CONFIG_DEFAULTS.branding, draft: b?.draft ? BrandingSchema.safeParse(b.draft).data ?? null : null }}
        footer={{ published: FooterSchema.safeParse(f?.value).data ?? CONFIG_DEFAULTS.footer, draft: f?.draft ? FooterSchema.safeParse(f.draft).data ?? null : null }}
      />
    </div>
  );
}
