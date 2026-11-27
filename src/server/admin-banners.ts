import { z } from "zod";

const dt = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?Z?)?)?$/).transform((s) => new Date(s));

export const BannerInput = z.object({
  message: z.string().trim().min(3).max(140),
  // Internal paths only — no open redirects or external links from the announcement bar.
  href: z.string().trim().regex(/^\/[a-zA-Z0-9/_?=&.-]*$/, "Use an internal path like /deals").max(200).nullable(),
  tone: z.enum(["violet", "mint", "blue"]),
  active: z.boolean(),
  startsAt: dt.nullable(),
  endsAt: dt.nullable(),
  sortOrder: z.number().int().min(0).max(100),
});
