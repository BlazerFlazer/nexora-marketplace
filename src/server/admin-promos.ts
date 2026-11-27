import { z } from "zod";
import { CATEGORY_SLUGS } from "@/lib/catalog/taxonomy";

const date = z.union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/)]).transform((s) => new Date(s));

export const PromoInput = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/, "3–24 letters, digits, - or _"),
    description: z.string().trim().max(160).default(""),
    type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"]),
    value: z.coerce.number().min(0).max(100000),
    startsAt: date,
    expiresAt: date.nullable(),
    usageLimit: z.coerce.number().int().min(1).max(1_000_000).nullable(),
    minOrderAmount: z.coerce.number().min(0).max(1_000_000),
    categorySlugs: z.array(z.enum(CATEGORY_SLUGS as [string, ...string[]])).max(12),
    enabled: z.boolean(),
  })
  .refine((p) => p.type !== "PERCENT" || p.value <= 100, { message: "Percent must be ≤ 100", path: ["value"] })
  .refine((p) => !p.expiresAt || p.expiresAt > p.startsAt, { message: "Expiry must be after start", path: ["expiresAt"] });
