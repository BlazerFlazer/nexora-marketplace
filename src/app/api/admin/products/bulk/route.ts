import { z } from "zod";
import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";

const Schema = z.object({
  ids: z.array(z.string().min(1).max(40)).min(1).max(200),
  action: z.enum(["archive", "activate", "draft", "hide", "show", "feature", "unfeature", "delete", "discount"]),
  value: z.number().min(0).max(90).optional(),
});

export const POST = adminRoute("catalog.manage", async (req, { log }) => {
  const { ids, action, value } = await body(req, Schema);
  const where = { id: { in: ids } };
  let count = 0;
  switch (action) {
    case "archive": count = (await db.product.updateMany({ where, data: { status: "ARCHIVED" } })).count; break;
    case "activate": count = (await db.product.updateMany({ where, data: { status: "ACTIVE" } })).count; break;
    case "draft": count = (await db.product.updateMany({ where, data: { status: "DRAFT" } })).count; break;
    case "hide": count = (await db.product.updateMany({ where, data: { visible: false } })).count; break;
    case "show": count = (await db.product.updateMany({ where, data: { visible: true } })).count; break;
    case "feature": count = (await db.product.updateMany({ where, data: { featured: true } })).count; break;
    case "unfeature": count = (await db.product.updateMany({ where, data: { featured: false } })).count; break;
    case "delete": count = (await db.product.deleteMany({ where })).count; break;
    case "discount": {
      const pct = value ?? 0;
      // Lock the discount against sync for imported products.
      await db.$executeRaw`UPDATE "Product" SET "discountPercent" = ${pct},
        "overriddenFields" = CASE WHEN source <> 'MANUAL' AND NOT ('discountPercent' = ANY("overriddenFields"))
          THEN array_append("overriddenFields", 'discountPercent') ELSE "overriddenFields" END
        WHERE id = ANY(${ids})`;
      count = ids.length;
      break;
    }
  }
  await log(`product.bulk_${action}`, undefined, { ids, value, count });
  return { count };
});
