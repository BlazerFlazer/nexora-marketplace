import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { adjustXp, setAchievement, setUserRole, setUserStatus } from "@/server/admin-users";

type Ctx = RouteContext<"/api/admin/users/[id]">;

export const GET = adminRoute<Ctx>("users.view", async (_req, _a, ctx) => {
  const { id } = await ctx.params;
  const u = await db.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, email: true, status: true, xp: true, createdAt: true, lastLoginAt: true, isSeeded: true, locale: true, currency: true,
      role: { select: { key: true, name: true } },
      orders: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, number: true, total: true, status: true, createdAt: true } },
      achievements: { select: { unlockedAt: true, achievement: { select: { key: true, name: true } } } },
      xpEvents: { orderBy: { createdAt: "desc" }, take: 20, select: { kind: true, ref: true, amount: true, createdAt: true } },
      analytics: { orderBy: { createdAt: "desc" }, take: 25, select: { type: true, createdAt: true, productId: true, category: true } },
      _count: { select: { sessions: true } },
    },
  });
  if (!u) throw new HttpError(404, "User not found");
  return u;
});

const Patch = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), status: z.enum(["ACTIVE", "SUSPENDED"]) }),
  z.object({ action: z.literal("role"), role: z.enum(["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER", "SUPPORT_MODERATOR", "CUSTOMER"]) }),
  z.object({ action: z.literal("xp"), delta: z.number().int().min(-100000).max(100000), reason: z.string().trim().min(2).max(80) }),
  z.object({ action: z.literal("achievement"), key: z.string().max(60), grant: z.boolean() }),
]);

export const PATCH = adminRoute<Ctx>("users.view", async (req, { admin, log }, ctx) => {
  const { id } = await ctx.params;
  const p = await body(req, Patch);
  switch (p.action) {
    case "status": await setUserStatus(admin, id, p.status); break;
    case "role": await setUserRole(admin, id, p.role); break;
    case "xp": await adjustXp(admin, id, p.delta, p.reason); break;
    case "achievement": await setAchievement(admin, id, p.key, p.grant); break;
  }
  await log(`user.${p.action}`, id, p);
  return { ok: true };
});
