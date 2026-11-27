import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { awardXp } from "@/server/xp";
import { XP_RULES } from "@/lib/xp";

export const PATCH = route(async (req) => {
  const user = await requireUser();
  const { name } = await body(req, z.object({ name: z.string().trim().min(2).max(60) }));
  await db.user.update({ where: { id: user.id }, data: { name } });
  const addresses = await db.demoAddress.count({ where: { userId: user.id } });
  const xp = addresses > 0 ? await awardXp(user.id, "profile_complete", "profile", XP_RULES.profile_complete) : null;
  return { ok: true, xp };
});
