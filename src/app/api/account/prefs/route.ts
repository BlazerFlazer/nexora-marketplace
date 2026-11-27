import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { PrefsSchema } from "@/lib/prefs";

export const PATCH = route(async (req) => {
  const user = await requireUser();
  const p = await body(req, PrefsSchema);
  await db.user.update({
    where: { id: user.id },
    data: { locale: p.locale, currency: p.currency, theme: p.theme, reducedMotion: p.motion === "reduced", stickmenOn: p.stickmen },
  });
  return { ok: true };
});
