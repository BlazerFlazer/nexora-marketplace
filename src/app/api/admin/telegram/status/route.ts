import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { botStatus, webhookUrl } from "@/server/telegram";
import { miniAppUrl } from "@/lib/telegram/bot-api";

/** Bot overview for the Telegram Control Center. Contains no secrets. */
export const GET = adminRoute("analytics.view", async () => {
  const week = new Date(Date.now() - 7 * 86_400_000);
  const [status, totalUsers, startedUsers, activeUsers, launches, launches7d, lastUpdate, delivery, updates] = await Promise.all([
    botStatus(),
    db.user.count({ where: { telegramId: { not: null } } }),
    db.user.count({ where: { telegramStartedAt: { not: null } } }),
    db.user.count({ where: { telegramId: { not: null }, lastLoginAt: { gte: week } } }),
    db.analyticsEvent.count({ where: { type: "tg_launch" } }),
    db.analyticsEvent.count({ where: { type: "tg_launch", createdAt: { gte: week } } }),
    db.telegramUpdate.findFirst({ orderBy: { receivedAt: "desc" }, select: { receivedAt: true, kind: true, status: true } }),
    db.telegramMessage.groupBy({ by: ["status"], _count: true }),
    db.telegramUpdate.groupBy({ by: ["status"], _count: true }),
  ]);
  return {
    bot: status,
    expectedWebhookUrl: webhookUrl(),
    miniAppUrl: miniAppUrl(),
    botUsername: process.env.TELEGRAM_BOT_USERNAME || null,
    secrets: {
      botToken: status.configured,
      webhookSecret: (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").length >= 16,
    },
    stats: {
      totalUsers,
      startedUsers,
      activeUsers,
      launches,
      launches7d,
      lastUpdate,
      delivery: Object.fromEntries(delivery.map((d) => [d.status, d._count])),
      updates: Object.fromEntries(updates.map((u) => [u.status, u._count])),
    },
  };
});
