import { z } from "zod";
import { body, route } from "@/lib/api";
import { getUser } from "@/lib/auth/session";
import { awardXp } from "@/server/xp";
import { XP_RULES } from "@/lib/xp";
import { CATEGORY_SLUGS } from "@/lib/catalog/taxonomy";
import { rateLimit } from "@/lib/security";

const STICKMAN_SECRETS = ["poke", "night-lamp", "footer-nap", "scroll-slide", "search-detective"] as const;
const COLLECTIONS = ["quiet-power", "night-shift", "weekend-reset", "glow-ritual"] as const;

const Schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("category_explore"), ref: z.enum(CATEGORY_SLUGS as [string, ...string[]]) }),
  z.object({ kind: z.literal("collection_discover"), ref: z.enum(COLLECTIONS) }),
  z.object({ kind: z.literal("compare"), ref: z.string().regex(/^[a-z0-9,]{10,200}$/i) }),
  z.object({ kind: z.literal("stickman_discover"), ref: z.enum(STICKMAN_SECRETS) }),
]);

/** Client-reported exploration events. Only whitelisted kinds/refs; each grants XP once. Guests get nothing. */
export const POST = route(async (req) => {
  const user = await getUser();
  if (!user) return { award: null, guest: true };
  await rateLimit(`xp:${user.id}`, 60, 60_000);
  const { kind, ref } = await body(req, Schema);
  const award = await awardXp(user.id, kind, ref, XP_RULES[kind]);
  return { award };
});
