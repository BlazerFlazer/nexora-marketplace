import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "../db";
import { getAdmin } from "../auth/session";
import { can } from "../auth/permissions";
import {
  CONFIG_DEFAULTS,
  CONFIG_SCHEMAS,
  DEFAULT_STICKMEN,
  StickmanSchema,
  type Branding,
  type ConfigKey,
  type FooterConfig,
  type HomepageConfig,
  type Rates,
  type StickmanSettings,
} from "./schema";
import type { TelegramConfig } from "../telegram/config";

type ConfigMap = { branding: Branding; homepage: HomepageConfig; footer: FooterConfig; rates: Rates; telegram: TelegramConfig };

export const PREVIEW_COOKIE = "nx_preview";

/** True only when a staff member with content.manage has switched on draft preview for this browser. */
const isDraftPreview = cache(async () => {
  try {
    if ((await cookies()).get(PREVIEW_COOKIE)?.value !== "1") return false;
    const admin = await getAdmin();
    return !!admin && can(admin.role, "content.manage");
  } catch {
    return false;
  }
});

/** Published configuration. Invalid or missing rows fall back to defaults instead of breaking the site. */
export const getConfig = cache(async <K extends ConfigKey>(key: K): Promise<ConfigMap[K]> => {
  try {
    const row = await db.siteConfiguration.findUnique({ where: { key } });
    if (row) {
      if (row.draft && (await isDraftPreview())) {
        const draft = CONFIG_SCHEMAS[key].safeParse(row.draft);
        if (draft.success) return draft.data as ConfigMap[K];
      }
      const parsed = CONFIG_SCHEMAS[key].safeParse(row.value);
      if (parsed.success) return parsed.data as ConfigMap[K];
    }
  } catch {
    // database unreachable → defaults keep the storefront usable
  }
  return CONFIG_DEFAULTS[key] as ConfigMap[K];
});

export async function getDraft<K extends ConfigKey>(key: K): Promise<ConfigMap[K]> {
  const row = await db.siteConfiguration.findUnique({ where: { key } });
  const candidate = row?.draft ?? row?.value;
  const parsed = CONFIG_SCHEMAS[key].safeParse(candidate);
  return (parsed.success ? parsed.data : CONFIG_DEFAULTS[key]) as ConfigMap[K];
}

export const getStickmanSettings = cache(async (): Promise<StickmanSettings> => {
  try {
    const row = await db.stickmanConfiguration.findUnique({ where: { id: "default" } });
    if (row) {
      const parsed = StickmanSchema.safeParse(row);
      if (parsed.success) return parsed.data;
    }
  } catch {}
  return DEFAULT_STICKMEN;
});

export const getActiveBanners = cache(async () => {
  const now = new Date();
  try {
    return await db.banner.findMany({
      where: {
        active: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      orderBy: { sortOrder: "asc" },
      take: 3,
    });
  } catch {
    return [];
  }
});
