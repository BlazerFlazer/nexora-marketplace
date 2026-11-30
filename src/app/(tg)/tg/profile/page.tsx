import { db } from "@/lib/db";
import { getUser } from "@/lib/auth/session";
import { levelProgress } from "@/lib/xp";
import { STATUS_LABELS } from "@/server/orders-labels";
import { TgProfile } from "@/components/tg/profile";

export const dynamic = "force-dynamic";

export default async function MiniAppProfile() {
  const session = await getUser();
  if (!session) return <TgProfile user={null} orders={[]} achievements={{ have: 0, total: 0 }} />;
  const [u, orders, have, total] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: session.id }, select: { name: true, email: true, xp: true, passwordHash: true, telegramUsername: true, telegramPhotoUrl: true, telegramNotify: true, telegramStartedAt: true } }),
    db.order.findMany({ where: { userId: session.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, number: true, total: true, status: true, createdAt: true } }),
    db.userAchievement.count({ where: { userId: session.id } }),
    db.achievement.count(),
  ]);
  const lp = levelProgress(u.xp);
  return (
    <TgProfile
      user={{
        name: u.name,
        email: u.email.endsWith("@telegram.nexora.local") ? null : u.email,
        telegramOnly: u.passwordHash === "telegram-only",
        username: u.telegramUsername,
        photoUrl: u.telegramPhotoUrl,
        xp: u.xp,
        level: lp.level,
        pct: lp.pct,
        toNext: lp.needed - lp.current,
        notify: u.telegramNotify,
        botStarted: !!u.telegramStartedAt,
      }}
      orders={orders.map((o) => ({ id: o.id, number: o.number, total: o.total.toFixed(2), status: STATUS_LABELS[o.status], date: o.createdAt.toISOString() }))}
      achievements={{ have, total }}
    />
  );
}
