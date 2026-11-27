import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { CONFIG_SCHEMAS, CONFIG_DEFAULTS, type ConfigKey, type HomepageConfig } from "@/lib/config/schema";
import { requireAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";

type Ctx = RouteContext<"/api/admin/config/[key]">;

function keyOf(k: string): ConfigKey {
  if (!(k in CONFIG_SCHEMAS)) throw new HttpError(404, "Unknown configuration key");
  return k as ConfigKey;
}

/** Exchange rates are a global setting; everything else is content. */
async function assertPerm(key: ConfigKey) {
  const admin = await requireAdmin();
  if (!can(admin.role, key === "rates" ? "settings.manage" : "content.manage")) throw new HttpError(403, "Missing permission");
}

export const GET = adminRoute<Ctx>("content.manage", async (_req, _a, ctx) => {
  const key = keyOf((await ctx.params).key);
  const row = await db.siteConfiguration.findUnique({ where: { key } });
  return { value: row?.value ?? CONFIG_DEFAULTS[key], draft: row?.draft ?? null, updatedAt: row?.updatedAt ?? null };
});

const Body = z.object({ value: z.unknown(), mode: z.enum(["draft", "publish", "discard"]) });

export const PUT = adminRoute<Ctx>("analytics.view", async (req, { admin, log }, ctx) => {
  const key = keyOf((await ctx.params).key);
  await assertPerm(key);
  const { value, mode } = await body(req, Body);
  if (mode === "discard") {
    await db.$executeRaw`UPDATE "SiteConfiguration" SET draft = NULL WHERE key = ${key}`;
    await log("config.discard", key);
    return { ok: true };
  }
  const parsed = CONFIG_SCHEMAS[key].parse(value);
  if (mode === "draft") {
    await db.siteConfiguration.upsert({ where: { key }, create: { key, value: CONFIG_DEFAULTS[key] as object, draft: parsed as object, updatedBy: admin.id }, update: { draft: parsed as object, updatedBy: admin.id } });
    await log("config.draft", key);
    return { ok: true };
  }
  await db.siteConfiguration.upsert({ where: { key }, create: { key, value: parsed as object, updatedBy: admin.id }, update: { value: parsed as object, updatedBy: admin.id } });
  await db.$executeRaw`UPDATE "SiteConfiguration" SET draft = NULL WHERE key = ${key}`;
  if (key === "homepage") {
    const sections = (parsed as HomepageConfig).sections;
    for (const [i, s] of sections.entries()) {
      await db.homepageSection.upsert({ where: { key: s.key }, create: { key: s.key, label: s.key, sortOrder: i, visible: s.visible }, update: { sortOrder: i, visible: s.visible } });
    }
  }
  await log("config.publish", key, { value: parsed });
  return { ok: true };
});
