import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ACHIEVEMENTS, earnedAchievements, type XpKind } from "@/lib/xp";

export interface XpAward {
  amount: number;
  unlocked: { key: string; name: string; icon: string; xp: number }[];
}

/** Grants XP once per (kind, ref). Returns null if it was already granted. */
export async function awardXp(userId: string, kind: XpKind, ref: string, amount: number): Promise<XpAward | null> {
  try {
    await db.$transaction([
      db.xPEvent.create({ data: { userId, kind, ref: ref.slice(0, 120), amount } }),
      db.user.update({ where: { id: userId }, data: { xp: { increment: amount } } }),
    ]);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
    throw e;
  }
  const unlocked = await evaluateAchievements(userId);
  return { amount, unlocked };
}

export async function evaluateAchievements(userId: string) {
  const [events, wishlistCount, orders, user, have] = await Promise.all([
    db.xPEvent.findMany({ where: { userId }, select: { kind: true, ref: true } }),
    db.wishlistItem.count({ where: { wishlist: { userId } } }),
    db.order.count({ where: { userId } }),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { xp: true, name: true }, }),
    db.userAchievement.findMany({ where: { userId }, select: { achievement: { select: { key: true } } } }),
  ]);
  const addresses = await db.demoAddress.count({ where: { userId } });
  const facts = {
    categories: events.filter((e) => e.kind === "category_explore").map((e) => e.ref),
    wishlistCount,
    compares: events.filter((e) => e.kind === "compare").length,
    orders,
    stickmen: events.filter((e) => e.kind === "stickman_discover").length,
    profileComplete: events.some((e) => e.kind === "profile_complete") || (addresses > 0 && user.name.length > 1),
    xp: user.xp,
  };
  const owned = new Set(have.map((h) => h.achievement.key));
  const fresh = earnedAchievements(facts).filter((k) => !owned.has(k));
  const unlocked: XpAward["unlocked"] = [];
  for (const key of fresh) {
    const def = ACHIEVEMENTS.find((a) => a.key === key)!;
    const ach = await db.achievement.upsert({
      where: { key },
      create: { key, name: def.name, description: def.description, icon: def.icon, xp: def.xp, hidden: !!def.hidden },
      update: {},
    });
    try {
      await db.userAchievement.create({ data: { userId, achievementId: ach.id } });
      await db.xPEvent.create({ data: { userId, kind: "achievement", ref: key, amount: ach.xp } });
      await db.user.update({ where: { id: userId }, data: { xp: { increment: ach.xp } } });
      await db.notification.create({
        data: { userId, title: `Achievement unlocked: ${ach.name}`, body: `${ach.description} +${ach.xp} XP (no monetary value).`, href: "/account/achievements" },
      });
      unlocked.push({ key, name: ach.name, icon: ach.icon, xp: ach.xp });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  return unlocked;
}
