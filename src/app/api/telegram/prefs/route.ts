import { z } from "zod";
import { body, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

/** Customer opt-in/out of Telegram order notifications. */
export const PATCH = route(async (req) => {
  const user = await requireUser();
  const { notify } = await body(req, z.object({ notify: z.boolean() }));
  await db.user.update({ where: { id: user.id }, data: { telegramNotify: notify } });
  return { ok: true, notify };
});
