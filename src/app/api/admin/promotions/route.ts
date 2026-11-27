import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { PromoInput } from "@/server/admin-promos";

export const POST = adminRoute("promotions.manage", async (req, { log }) => {
  const input = await body(req, PromoInput);
  if (await db.promoCode.findUnique({ where: { code: input.code } })) throw new HttpError(409, "Code already exists");
  const p = await db.promoCode.create({ data: input });
  await log("promo.create", p.id, { code: p.code });
  return { id: p.id };
});
