import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { CONFIG_DEFAULTS } from "@/lib/config/schema";
import { TelegramConfigSchema } from "@/lib/telegram/config";
import { PageHead } from "@/components/admin/ui";
import { TelegramControl } from "@/components/admin/telegram-control";

export const metadata = { title: "Telegram" };

export default async function AdminTelegram() {
  const admin = await pageAdmin("analytics.view");
  const [row, users, me] = await Promise.all([
    db.siteConfiguration.findUnique({ where: { key: "telegram" } }),
    db.user.findMany({
      where: { telegramId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true, name: true, email: true, telegramId: true, telegramUsername: true, telegramStartedAt: true, telegramNotify: true, createdAt: true, lastLoginAt: true, passwordHash: true,
        _count: { select: { orders: true } },
      },
    }),
    db.user.findUniqueOrThrow({ where: { id: admin.id }, select: { telegramChatId: true, telegramStartedAt: true, adminNotify: true } }),
  ]);
  const config = TelegramConfigSchema.safeParse(row?.value).data ?? CONFIG_DEFAULTS.telegram;
  return (
    <div>
      <PageHead title="Telegram Control Center" sub="Bot, Mini App and notification settings. Messages are only ever sent to people who pressed Start in the bot; there is no bulk messaging." />
      <TelegramControl
        config={config}
        canEditContent={can(admin.role, "content.manage")}
        canSetup={can(admin.role, "settings.manage")}
        canViewUsers={can(admin.role, "users.view")}
        me={{ linked: !!me.telegramChatId && !!me.telegramStartedAt, adminNotify: me.adminNotify }}
        users={
          can(admin.role, "users.view")
            ? users.map((u) => ({
                id: u.id,
                name: u.name,
                email: u.email.endsWith("@telegram.nexora.local") ? null : u.email,
                telegramId: u.telegramId!.toString(),
                username: u.telegramUsername,
                botStarted: !!u.telegramStartedAt,
                notify: u.telegramNotify,
                createdAt: u.createdAt.toISOString(),
                lastSeen: u.lastLoginAt?.toISOString() ?? null,
                webLinked: u.passwordHash !== "telegram-only",
                orders: u._count.orders,
              }))
            : []
        }
      />
    </div>
  );
}
