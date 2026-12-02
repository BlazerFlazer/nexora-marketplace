import "server-only";
import { Prisma, type User } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { getConfig } from "@/lib/config/site";
import { BOT_COMMANDS, type TelegramConfig } from "@/lib/telegram/config";
import type { TelegramUser } from "@/lib/telegram/init-data";
import { callApi, botConfigured, esc, miniAppUrl, sendMessage, TelegramApiError, type InlineButton } from "@/lib/telegram/bot-api";
import { levelFor } from "@/lib/xp";
import { cartInclude, cartView } from "./cart";
import { STATUS_LABELS } from "./orders-labels";
import { track } from "./analytics";
import { recordEvent } from "./system";
import { rateLimit } from "@/lib/security";

const PLACEHOLDER_HASH = "telegram-only";
const usd = (v: { toString(): string } | number | string) => `$${Number(v.toString()).toFixed(2)}`;

// ───────────────────────── accounts ─────────────────────────

/**
 * Returns the NEXORA account for a *verified* Telegram user (from validated initData or a webhook update
 * authenticated by the secret token). Never call this with client-supplied user objects.
 */
export async function findOrCreateTelegramUser(tg: TelegramUser, opts: { linkToUserId?: string | null } = {}): Promise<{ user: User; created: boolean; linked: boolean }> {
  const tgId = BigInt(tg.id);
  const name = [tg.first_name, tg.last_name].filter(Boolean).join(" ").trim() || tg.username || `Telegram ${tg.id}`;
  const existing = await db.user.findUnique({ where: { telegramId: tgId } });
  if (existing) {
    const user = await db.user.update({ where: { id: existing.id }, data: { telegramUsername: tg.username ?? null, telegramPhotoUrl: tg.photo_url ?? null, lastLoginAt: new Date() } });
    return { user, created: false, linked: false };
  }
  // A signed-in web customer opening the Mini App links this Telegram identity to their account.
  if (opts.linkToUserId) {
    const target = await db.user.findUnique({ where: { id: opts.linkToUserId }, include: { role: true } });
    if (target && !target.telegramId && target.role.key === "CUSTOMER") {
      const user = await db.user.update({ where: { id: target.id }, data: { telegramId: tgId, telegramUsername: tg.username ?? null, telegramPhotoUrl: tg.photo_url ?? null } });
      return { user, created: false, linked: true };
    }
  }
  const role = await db.role.findUniqueOrThrow({ where: { key: "CUSTOMER" } });
  const locale = tg.language_code?.startsWith("ru") ? "ru" : tg.language_code?.startsWith("uz") ? "uz" : "en";
  try {
    const user = await db.user.create({
      data: {
        email: `tg${tg.id}@telegram.nexora.local`,
        name: name.slice(0, 60),
        passwordHash: PLACEHOLDER_HASH, // not a scrypt record → password sign-in is impossible for this account
        roleId: role.id,
        locale,
        telegramId: tgId,
        telegramUsername: tg.username ?? null,
        telegramPhotoUrl: tg.photo_url ?? null,
        lastLoginAt: new Date(),
        wishlist: { create: {} },
        notifications: { create: { title: "Welcome to NEXORA", body: "Your Telegram account is connected. Everything here is a demonstration — nothing is charged.", href: "/tg" } },
      },
    });
    await track({ type: "register", userId: user.id, meta: { via: "telegram" } });
    void notifyAdmins("newUser", `👤 New Telegram customer: <b>${esc(user.name)}</b>${tg.username ? ` (@${esc(tg.username)})` : ""}`);
    return { user, created: true, linked: false };
  } catch (e) {
    // Two concurrent first launches: the unique telegramId lets exactly one insert win.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const user = await db.user.findUniqueOrThrow({ where: { telegramId: tgId } });
      return { user, created: false, linked: false };
    }
    throw e;
  }
}

export function isTelegramPlaceholder(u: Pick<User, "passwordHash">) {
  return u.passwordHash === PLACEHOLDER_HASH;
}

/**
 * Folds a Telegram-only placeholder account into a real web account (account linking),
 * then moves the Telegram identity onto the web account. Runs in one transaction.
 */
export async function mergeIntoWebAccount(placeholderId: string, webUserId: string) {
  if (placeholderId === webUserId) return;
  await db.$transaction(async (tx) => {
    const from = await tx.user.findUniqueOrThrow({ where: { id: placeholderId } });
    if (!isTelegramPlaceholder(from)) throw new Error("Only Telegram-only accounts can be merged");
    await tx.order.updateMany({ where: { userId: from.id }, data: { userId: webUserId } });
    await tx.demoAddress.updateMany({ where: { userId: from.id }, data: { userId: webUserId } });
    await tx.notification.updateMany({ where: { userId: from.id }, data: { userId: webUserId } });
    const fromCart = await tx.cart.findFirst({ where: { userId: from.id }, include: { items: true } });
    if (fromCart?.items.length) {
      let target = await tx.cart.findFirst({ where: { userId: webUserId } });
      target ??= await tx.cart.create({ data: { userId: webUserId } });
      for (const i of fromCart.items) {
        await tx.cartItem.upsert({
          where: { cartId_productId: { cartId: target.id, productId: i.productId } },
          create: { cartId: target.id, productId: i.productId, quantity: i.quantity },
          update: { quantity: { increment: i.quantity } },
        });
      }
    }
    const fromWl = await tx.wishlist.findUnique({ where: { userId: from.id }, include: { items: true } });
    if (fromWl?.items.length) {
      const wl = await tx.wishlist.upsert({ where: { userId: webUserId }, create: { userId: webUserId }, update: {} });
      await tx.wishlistItem.createMany({ data: fromWl.items.map((i) => ({ wishlistId: wl.id, productId: i.productId })), skipDuplicates: true });
    }
    await tx.user.update({ where: { id: from.id }, data: { telegramId: null } });
    await tx.user.update({
      where: { id: webUserId },
      data: {
        telegramId: from.telegramId,
        telegramUsername: from.telegramUsername,
        telegramPhotoUrl: from.telegramPhotoUrl,
        telegramChatId: from.telegramChatId,
        telegramStartedAt: from.telegramStartedAt,
        xp: { increment: from.xp },
      },
    });
    await tx.session.deleteMany({ where: { userId: from.id } });
    await tx.user.delete({ where: { id: from.id } });
  });
}

export async function createLinkCode(userId: string, purpose: "account" | "admin") {
  const code = randomBytes(9).toString("base64url");
  await db.telegramLinkCode.deleteMany({ where: { userId, usedAt: null } });
  await db.telegramLinkCode.create({ data: { code, userId, purpose, expiresAt: new Date(Date.now() + 15 * 60_000) } });
  return code;
}

// ───────────────────────── outbound messages ─────────────────────────

type Recipient = Pick<User, "id" | "telegramChatId" | "telegramStartedAt" | "telegramNotify">;

/**
 * Sends a message to a user who has explicitly started the bot (consent). Deduplicated by `dedupeKey`
 * so retries never double-notify. Returns the delivery status.
 */
export async function notifyUser(user: Recipient, kind: string, text: string, keyboard?: InlineButton[][], dedupeKey?: string): Promise<"sent" | "skipped" | "failed" | "duplicate"> {
  if (!user.telegramChatId || !user.telegramStartedAt || !user.telegramNotify || !botConfigured()) return "skipped";
  if (dedupeKey) {
    try {
      await db.telegramMessage.create({ data: { userId: user.id, chatId: user.telegramChatId, kind, dedupeKey, status: "pending" } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate";
      throw e;
    }
  }
  const finish = async (status: string, error?: string) => {
    if (dedupeKey) await db.telegramMessage.update({ where: { dedupeKey }, data: { status, error } });
    else await db.telegramMessage.create({ data: { userId: user.id, chatId: user.telegramChatId!, kind, status, error } });
  };
  try {
    await sendMessage(user.telegramChatId, text, keyboard);
    await finish("sent");
    return "sent";
  } catch (e) {
    const err = e instanceof TelegramApiError ? `${e.code} ${e.description}` : "send failed";
    // 403 = the user blocked the bot: stop messaging them.
    if (e instanceof TelegramApiError && e.code === 403) await db.user.update({ where: { id: user.id }, data: { telegramNotify: false } });
    await finish("failed", err.slice(0, 200));
    return "failed";
  }
}

export type AdminEvent = "newOrder" | "newUser" | "cancellation" | "errors" | "syncFailures";

/** Notifies staff who linked their chat in the Telegram Control Center and enabled admin alerts. */
export async function notifyAdmins(event: AdminEvent, text: string, dedupeKey?: string) {
  try {
    if (!botConfigured()) return;
    const cfg = await getConfig("telegram");
    if (!cfg.notifications[event]) return;
    if (event === "errors" || event === "syncFailures") {
      try {
        await rateLimit(`tg-admin-alert:${event}`, 3, 10 * 60_000);
      } catch {
        return; // throttled: at most 3 alerts of this kind per 10 minutes
      }
    }
    const admins = await db.user.findMany({
      where: { adminNotify: true, telegramChatId: { not: null }, telegramStartedAt: { not: null }, status: "ACTIVE", role: { key: { not: "CUSTOMER" } } },
      select: { id: true, telegramChatId: true, telegramStartedAt: true, telegramNotify: true },
    });
    for (const a of admins) await notifyUser({ ...a, telegramNotify: true }, `admin_${event}`, `<b>NEXORA Control</b>\n${text}`, undefined, dedupeKey ? `${dedupeKey}:${a.id}` : undefined);
  } catch (e) {
    console.error(JSON.stringify({ level: "error", source: "telegram", message: "admin notify failed", error: e instanceof Error ? e.message : String(e) }));
  }
}

export async function notifyOrderPlaced(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true, user: true } });
  if (!order) return;
  const cfg = await getConfig("telegram");
  const items = order.items.map((i) => `• ${esc(i.title)} × ${i.quantity} — ${usd(i.lineTotal)}`).join("\n");
  if (order.user) {
    const text = cfg.orderTemplate.replace("{number}", esc(order.number)).replace("{items}", items).replace("{total}", usd(order.total));
    await notifyUser(order.user, "order_confirmation", text, [[{ text: "View order", web_app: { url: miniAppUrl(`/orders/${order.id}`) } }]], `order:${order.id}`);
  }
  await notifyAdmins("newOrder", `🛍 New demo order <b>${esc(order.number)}</b> — ${usd(order.total)} (not charged)\n${items}`, `admin-order:${order.id}`);
}

export async function notifyOrderStatus(orderId: string, status: keyof typeof STATUS_LABELS, note: string) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { user: true } });
  if (!order) return;
  const cfg = await getConfig("telegram");
  if (order.user && cfg.notifications.customerOrderUpdates) {
    await notifyUser(
      order.user,
      "order_status",
      `📦 Demo order <b>${esc(order.number)}</b>: <b>${esc(STATUS_LABELS[status])}</b>\n${esc(note)}\n\n<i>Simulated — no real shipment.</i>`,
      [[{ text: "Track order", web_app: { url: miniAppUrl(`/orders/${order.id}`) } }]],
      `status:${order.id}:${status}`,
    );
  }
  if (status === "CANCELLED") await notifyAdmins("cancellation", `✖️ Demo order <b>${esc(order.number)}</b> was cancelled.`, `admin-cancel:${order.id}`);
}

// ───────────────────────── webhook ─────────────────────────

const From = z.object({ id: z.number().int(), is_bot: z.boolean().optional(), first_name: z.string().default(""), last_name: z.string().optional(), username: z.string().optional(), language_code: z.string().optional() });
export const UpdateSchema = z.object({
  update_id: z.number().int().nonnegative(),
  message: z
    .object({
      message_id: z.number().int(),
      chat: z.object({ id: z.number().int(), type: z.string() }),
      from: From.optional(),
      text: z.string().max(4096).optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string(),
      from: From,
      data: z.string().max(64).optional(),
      message: z.object({ chat: z.object({ id: z.number().int(), type: z.string() }) }).optional(),
    })
    .optional(),
});
export type Update = z.infer<typeof UpdateSchema>;

/** Processes a webhook update exactly once (update_id is the idempotency key). */
export async function processUpdate(update: Update): Promise<"processed" | "duplicate" | "ignored" | "failed"> {
  const kind = update.message ? "message" : update.callback_query ? "callback_query" : "other";
  const fromId = update.message?.from?.id ?? update.callback_query?.from.id;
  try {
    await db.telegramUpdate.create({ data: { updateId: BigInt(update.update_id), kind, fromId: fromId ? BigInt(fromId) : null } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate";
    throw e;
  }
  try {
    const handled = update.message ? await onMessage(update.message) : update.callback_query ? await onCallback(update.callback_query) : false;
    if (!handled) await db.telegramUpdate.update({ where: { updateId: BigInt(update.update_id) }, data: { status: "ignored" } });
    return handled ? "processed" : "ignored";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.telegramUpdate.update({ where: { updateId: BigInt(update.update_id) }, data: { status: "failed", error: msg.slice(0, 300) } });
    await recordEvent("error", "telegram", "update processing failed", { updateId: update.update_id, error: msg.slice(0, 300) });
    return "failed";
  }
}

type Msg = NonNullable<Update["message"]>;
type Cb = NonNullable<Update["callback_query"]>;

async function chatUser(from: z.infer<typeof From>, chatId: number): Promise<User> {
  const { user } = await findOrCreateTelegramUser({ id: from.id, first_name: from.first_name, last_name: from.last_name, username: from.username, language_code: from.language_code });
  if (user.telegramChatId?.toString() !== String(chatId) || !user.telegramStartedAt) {
    return db.user.update({ where: { id: user.id }, data: { telegramChatId: BigInt(chatId), telegramStartedAt: user.telegramStartedAt ?? new Date() } });
  }
  return user;
}

const openButton = (text = "OPEN NEXORA MARKETPLACE", path = ""): InlineButton => ({ text, web_app: { url: miniAppUrl(path) } });

function welcomeKeyboard(): InlineButton[][] {
  return [
    [openButton()],
    [openButton("Browse Catalog", "/catalog"), { text: "My Orders", callback_data: "orders" }],
    [{ text: "Support", callback_data: "support" }, { text: "About NEXORA", callback_data: "about" }],
  ];
}

async function onMessage(m: Msg): Promise<boolean> {
  if (m.chat.type !== "private" || !m.from || m.from.is_bot || !m.text) return false;
  const [rawCmd, ...args] = m.text.trim().split(/\s+/);
  const cmd = rawCmd!.toLowerCase().replace(/@\w+$/, "");
  const cfg = await getConfig("telegram");
  // /start is the explicit opt-in: the chat id is stored only from here (and from /link).
  if (cmd === "/start") {
    const user = await chatUser(m.from, m.chat.id);
    const payload = args[0] ?? "";
    if (payload.startsWith("link_")) return linkWithCode(payload.slice(5), m.from, m.chat.id);
    const target = payload.startsWith("p_") ? `/product/${payload.slice(2).replace(/[^a-z0-9-]/gi, "")}` : "";
    await reply(user, "welcome", cfg.welcomeMessage, target ? [[openButton("Open product", target)], ...welcomeKeyboard()] : welcomeKeyboard());
    return true;
  }
  if (cmd === "/link" && args[0]) return linkWithCode(args[0], m.from, m.chat.id);
  const user = await chatUser(m.from, m.chat.id);
  switch (cmd) {
    case "/shop":
      await reply(user, "command", "🛍 Tap below to open the NEXORA marketplace inside Telegram.", [[openButton()]]);
      return true;
    case "/catalog":
      await reply(user, "command", "<b>Catalog</b>\nPick a world or browse everything:", [
        [openButton("All products", "/catalog")],
        [openButton("Smartphones", "/catalog?category=smartphones"), openButton("Fashion", "/catalog?category=fashion")],
        [openButton("Beauty", "/catalog?category=beauty"), openButton("Gaming", "/catalog?category=gaming")],
        [openButton("All categories", "/categories")],
      ]);
      return true;
    case "/cart":
      await reply(user, "command", await cartText(user.id), [[openButton("Open cart", "/cart")]]);
      return true;
    case "/orders":
      await sendOrders(user);
      return true;
    case "/profile": {
      const orders = await db.order.count({ where: { userId: user.id } });
      const email = user.email.endsWith("@telegram.nexora.local") ? "not linked (Telegram-only account)" : esc(user.email);
      await reply(user, "command", `<b>${esc(user.name)}</b>\nLevel ${levelFor(user.xp)} · ${user.xp} XP <i>(no monetary value)</i>\nDemo orders: ${orders}\nWeb account: ${email}`, [[openButton("Open profile", "/profile")]]);
      return true;
    }
    case "/help":
      await reply(user, "command", `<b>NEXORA commands</b>\n${BOT_COMMANDS.map((c) => `/${c.command} — ${esc(c.description)}`).join("\n")}`);
      return true;
    case "/support":
      await sendSupport(user, cfg);
      return true;
    case "/about":
      await reply(user, "command", cfg.aboutText, [[openButton()]]);
      return true;
    default:
      await reply(user, "command", "I understand commands like /shop, /cart and /orders. Send /help for the full list.", [[openButton()]]);
      return true;
  }
}

async function onCallback(c: Cb): Promise<boolean> {
  const chatId = c.message?.chat.id;
  await callApi("answerCallbackQuery", { callback_query_id: c.id }).catch(() => {});
  if (!chatId || c.message?.chat.type !== "private") return false;
  const user = await chatUser(c.from, chatId);
  const cfg = await getConfig("telegram");
  if (c.data === "orders") await sendOrders(user);
  else if (c.data === "support") await sendSupport(user, cfg);
  else if (c.data === "about") await reply(user, "command", cfg.aboutText, [[openButton()]]);
  else return false;
  return true;
}

async function reply(user: User, kind: string, text: string, keyboard?: InlineButton[][]) {
  // Replies to a user's own command are always allowed (they initiated the interaction).
  await notifyUser({ ...user, telegramNotify: true }, kind, text, keyboard);
}

async function sendOrders(user: User) {
  const orders = await db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5 });
  if (!orders.length) {
    await reply(user, "command", "You have no demo orders yet. Open the marketplace to place one — nothing is charged.", [[openButton()]]);
    return;
  }
  const lines = orders.map((o) => `• <b>${esc(o.number)}</b> — ${usd(o.total)} · ${esc(STATUS_LABELS[o.status])}`).join("\n");
  await reply(user, "command", `<b>Recent demo orders</b>\n${lines}\n\n<i>Demonstration only.</i>`, orders.slice(0, 3).map((o) => [openButton(`View ${o.number}`, `/orders/${o.id}`)]));
}

async function sendSupport(user: User, cfg: TelegramConfig) {
  const kb: InlineButton[][] = cfg.supportUsername ? [[{ text: "Message support", url: `https://t.me/${cfg.supportUsername}` }]] : [];
  await reply(user, "command", cfg.supportText, kb.length ? kb : undefined);
}

async function cartText(userId: string): Promise<string> {
  const cart = await db.cart.findFirst({ where: { userId }, include: cartInclude, orderBy: { updatedAt: "desc" } });
  const view = await cartView(cart);
  if (!view.items.length) return "🛒 Your cart is empty.";
  const lines = view.items.slice(0, 8).map((i) => `• ${esc(i.title)} × ${i.quantity} — ${usd(i.lineTotal)}`).join("\n");
  return `🛒 <b>Your cart</b> (${view.quote.itemCount} items)\n${lines}\n\nTotal: <b>${usd(view.quote.total)}</b> <i>(demo, calculated on the server)</i>`;
}

async function linkWithCode(code: string, from: z.infer<typeof From>, chatId: number): Promise<boolean> {
  const rec = await db.telegramLinkCode.findUnique({ where: { code: code.slice(0, 32) }, include: { user: true } });
  const now = new Date();
  if (!rec || rec.usedAt || rec.expiresAt < now) {
    await sendMessage(chatId, "This link code is invalid or expired. Create a new one in NEXORA.").catch(() => {});
    return true;
  }
  await db.telegramLinkCode.update({ where: { code: rec.code }, data: { usedAt: now } });
  if (rec.purpose === "admin") {
    await db.user.update({ where: { id: rec.userId }, data: { telegramChatId: BigInt(chatId), telegramStartedAt: rec.user.telegramStartedAt ?? now, adminNotify: true } });
    await sendMessage(chatId, "🔔 Admin notifications are now connected to this chat. Manage them in NEXORA Control → Telegram.").catch(() => {});
    return true;
  }
  // Account linking: attach this verified Telegram identity to the web account that created the code.
  const tgId = BigInt(from.id);
  const holder = await db.user.findUnique({ where: { telegramId: tgId } });
  if (holder && holder.id !== rec.userId) {
    if (!isTelegramPlaceholder(holder)) {
      await sendMessage(chatId, "This Telegram account is already linked to another NEXORA web account.").catch(() => {});
      return true;
    }
    await mergeIntoWebAccount(holder.id, rec.userId);
  }
  await db.user.update({
    where: { id: rec.userId },
    data: { telegramId: tgId, telegramUsername: from.username ?? null, telegramChatId: BigInt(chatId), telegramStartedAt: rec.user.telegramStartedAt ?? now },
  });
  await sendMessage(chatId, "🔗 Your Telegram account is now linked to your NEXORA web account. Cart, wishlist and orders are shared.", [[openButton()]]).catch(() => {});
  return true;
}

// ───────────────────────── bot administration ─────────────────────────

export async function botStatus() {
  if (!botConfigured()) return { configured: false as const };
  try {
    const [me, hook] = await Promise.all([
      callApi<{ id: number; username: string; first_name: string; can_join_groups: boolean }>("getMe"),
      callApi<{ url: string; pending_update_count: number; last_error_date?: number; last_error_message?: string; max_connections?: number }>("getWebhookInfo"),
    ]);
    return { configured: true as const, ok: true as const, me, webhook: hook };
  } catch (e) {
    return { configured: true as const, ok: false as const, error: e instanceof TelegramApiError ? `${e.code} ${e.description}` : "unreachable" };
  }
}

export function webhookUrl() {
  return `${miniAppUrl().replace(/\/tg$/, "")}/api/telegram/webhook`;
}

/** Registers the webhook (with secret_token), commands, menu button and descriptions. */
export async function applyBotSetup(cfg: TelegramConfig) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || secret.length < 16) throw new Error("TELEGRAM_WEBHOOK_SECRET is not configured");
  const results: Record<string, string> = {};
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      results[name] = "ok";
    } catch (e) {
      results[name] = e instanceof TelegramApiError ? e.description : "failed";
    }
  };
  await step("setWebhook", () => callApi("setWebhook", { url: webhookUrl(), secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: false, max_connections: 40 }));
  await step("setMyCommands", () => callApi("setMyCommands", { commands: BOT_COMMANDS }));
  await step("setChatMenuButton", () => callApi("setChatMenuButton", { menu_button: { type: "web_app", text: cfg.menuButtonText, web_app: { url: miniAppUrl() } } }));
  await step("setMyShortDescription", () => callApi("setMyShortDescription", { short_description: cfg.shortDescription }));
  await step("setMyDescription", () => callApi("setMyDescription", { description: cfg.description }));
  return results;
}
