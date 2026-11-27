import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { CONFIG_DEFAULTS, HomepageSchema } from "@/lib/config/schema";
import { CATEGORIES } from "@/lib/catalog/taxonomy";
import { PageHead } from "@/components/admin/ui";
import { HomepageEditor } from "@/components/admin/homepage-editor";

export const metadata = { title: "Homepage" };

export default async function AdminHomepage() {
  await pageAdmin("content.manage");
  const row = await db.siteConfiguration.findUnique({ where: { key: "homepage" } });
  const published = HomepageSchema.safeParse(row?.value).data ?? CONFIG_DEFAULTS.homepage;
  const draft = row?.draft ? HomepageSchema.safeParse(row.draft).data ?? null : null;
  const featured = await db.product.findMany({ where: { slug: { in: (draft ?? published).featuredProductSlugs } }, select: { slug: true, title: true, thumbnail: true } });
  return (
    <div>
      <PageHead title="Homepage" sub="Edit hero copy, the featured collection and section order. Save a draft to preview it live, then publish." />
      <HomepageEditor published={published} draft={draft} categories={CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }))} featured={featured} />
    </div>
  );
}
