import "server-only";

/**
 * Minimal Telegram Bot API client. The token is read from the server environment only
 * (Cloudflare secret TELEGRAM_BOT_TOKEN) and never leaves the server.
 */

export function botToken(): string | null {
  const t = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return t && /^\d+:[A-Za-z0-9_-]{30,}$/.test(t) ? t : null;
}

export function botConfigured(): boolean {
  return botToken() !== null;
}

export class TelegramApiError extends Error {
  constructor(
    public method: string,
    public code: number,
    public description: string,
    public retryAfter?: number,
  ) {
    super(`${method}: ${code} ${description}`);
  }
}

export async function callApi<T = unknown>(method: string, payload: Record<string, unknown> = {}, timeoutMs = 8000): Promise<T> {
  const token = botToken();
  if (!token) throw new TelegramApiError(method, 0, "Bot token not configured");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => null)) as { ok: boolean; result?: T; error_code?: number; description?: string; parameters?: { retry_after?: number } } | null;
    if (!data?.ok) throw new TelegramApiError(method, data?.error_code ?? res.status, data?.description ?? "Request failed", data?.parameters?.retry_after);
    return data.result as T;
  } catch (e) {
    if (e instanceof TelegramApiError) throw e;
    throw new TelegramApiError(method, 0, e instanceof Error && e.name === "AbortError" ? "Timed out" : "Network error");
  } finally {
    clearTimeout(timer);
  }
}

export type InlineButton = { text: string; web_app?: { url: string }; url?: string; callback_data?: string };

export function sendMessage(chatId: number | bigint | string, text: string, keyboard?: InlineButton[][]) {
  return callApi<{ message_id: number }>("sendMessage", {
    chat_id: chatId.toString(),
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });
}

/** Escape user/catalog-provided text for Telegram's HTML parse mode. */
export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Public base URL of the deployment (Mini App + webhook). */
export function appUrl(): string {
  return (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function miniAppUrl(path = ""): string {
  return `${appUrl()}/tg${path}`;
}

/** t.me deep link that opens the bot's Main Mini App with a start parameter. */
export function deepLink(startParam?: string): string | null {
  const u = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (!u) return null;
  return `https://t.me/${u}${startParam ? `?startapp=${encodeURIComponent(startParam)}` : ""}`;
}
