import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { findOrCreateTelegramUser, mergeIntoWebAccount, notifyUser, processUpdate } from "@/server/telegram";
import { db as appDb } from "@/lib/db";

/** Runs against nexora_test (see tests/setup.ts). TELEGRAM_BOT_TOKEN is unset, so nothing is sent. */
const db = new PrismaClient();

beforeAll(async () => {
  await db.$executeRawUnsafe(`TRUNCATE "TelegramUpdate","TelegramMessage","TelegramLinkCode","Notification","AnalyticsEvent","WishlistItem","Wishlist","CartItem","Cart","Session","OrderStatusHistory","OrderItem","DemoPayment","PromoCodeUsage","Order","User","RolePermission","Role","SiteConfiguration" CASCADE`);
  for (const key of ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER", "SUPPORT_MODERATOR", "CUSTOMER"] as const) await db.role.create({ data: { key, name: key, description: key } });
});
afterAll(async () => {
  await db.$disconnect();
  await appDb.$disconnect();
});

const tgUser = { id: 777001, first_name: "Nova", last_name: "Demo", username: "nova" };

describe("Telegram accounts", () => {
  it("creates exactly one account per verified Telegram identity, even under concurrency", async () => {
    const [a, b] = await Promise.all([findOrCreateTelegramUser(tgUser), findOrCreateTelegramUser(tgUser)]);
    expect(a.user.id).toBe(b.user.id);
    expect(await db.user.count({ where: { telegramId: BigInt(777001) } })).toBe(1);
    expect(a.user.passwordHash).toBe("telegram-only"); // cannot be used for password sign-in
  });

  it("links a signed-in web customer instead of creating a duplicate", async () => {
    const role = await db.role.findUniqueOrThrow({ where: { key: "CUSTOMER" } });
    const web = await db.user.create({ data: { email: "web@example.com", name: "Web", passwordHash: "scrypt$x", roleId: role.id } });
    const r = await findOrCreateTelegramUser({ id: 777002, first_name: "Web" }, { linkToUserId: web.id });
    expect(r).toMatchObject({ linked: true, created: false });
    expect(r.user.id).toBe(web.id);
  });

  it("merges a Telegram-only account into a web account (orders, cart, XP move; placeholder removed)", async () => {
    const role = await db.role.findUniqueOrThrow({ where: { key: "CUSTOMER" } });
    const web = await db.user.create({ data: { email: "merge@example.com", name: "Merge", passwordHash: "scrypt$y", roleId: role.id, xp: 10 } });
    const { user: tgOnly } = await findOrCreateTelegramUser({ id: 777003, first_name: "Tg" });
    await db.user.update({ where: { id: tgOnly.id }, data: { xp: 25 } });
    await mergeIntoWebAccount(tgOnly.id, web.id);
    const after = await db.user.findUniqueOrThrow({ where: { id: web.id } });
    expect(after.telegramId?.toString()).toBe("777003");
    expect(after.xp).toBe(35);
    expect(await db.user.findUnique({ where: { id: tgOnly.id } })).toBeNull();
  });
});

describe("webhook processing", () => {
  const start = (updateId: number, fromId = 777004) => ({
    update_id: updateId,
    message: { message_id: 1, chat: { id: fromId, type: "private" }, from: { id: fromId, first_name: "Starter" }, text: "/start" },
  });

  it("records consent (chat id) on /start and is idempotent per update_id", async () => {
    expect(await processUpdate(start(9001))).toBe("processed");
    expect(await processUpdate(start(9001))).toBe("duplicate");
    const u = await db.user.findUniqueOrThrow({ where: { telegramId: BigInt(777004) } });
    expect(u.telegramChatId?.toString()).toBe("777004");
    expect(u.telegramStartedAt).not.toBeNull();
    expect(await db.telegramUpdate.count({ where: { updateId: BigInt(9001) } })).toBe(1);
  });

  it("ignores group chats and bots", async () => {
    expect(await processUpdate({ update_id: 9002, message: { message_id: 2, chat: { id: -100, type: "supergroup" }, from: { id: 5, first_name: "G" }, text: "/start" } })).toBe("ignored");
    expect(await processUpdate({ update_id: 9003, message: { message_id: 3, chat: { id: 6, type: "private" }, from: { id: 6, is_bot: true, first_name: "B" }, text: "/start" } })).toBe("ignored");
  });

  it("never messages users who have not started the bot", async () => {
    const { user } = await findOrCreateTelegramUser({ id: 777005, first_name: "Silent" });
    expect(await notifyUser(user, "test", "hello")).toBe("skipped");
  });
});
