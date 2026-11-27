import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { PromoInput } from "@/server/admin-promos";

type Ctx = RouteContext<"/api/admin/promotions/[id]">;

export const PUT = adminRoute<Ctx>("promotions.manage", async (req, { log }, ctx) => {
  const { id } = await ctx.params;
  const input = await body(req, PromoInput);
  const clash = await db.promoCode.findUnique({ where: { code: input.code } });
  if (clash && clash.id !== id) throw new HttpError(409, "Code already exists");
  await db.promoCode.update({ where: { id }, data: input });
  await log("promo.update", id, { code: input.code });
  return { ok: true };
});

export const DELETE = adminRoute<Ctx>("promotions.manage", async (_req, { log }, ctx) => {
  const { id } = await ctx.params;
  const used = await db.promoCodeUsage.count({ where: { promoCodeId: id } });
  if (used > 0) {
    // Keep history intact: codes with usages are disabled instead of deleted.
    await db.promoCode.update({ where: { id }, data: { enabled: false } });
    await log("promo.disable", id, { reason: "has usages" });
    return { ok: true, disabled: true };
  }
  await db.promoCode.delete({ where: { id } });
  await log("promo.delete", id);
  return { ok: true, disabled: false };
});
