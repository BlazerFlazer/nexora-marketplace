import { describe, expect, it } from "vitest";
import { signInitData, validateInitData } from "@/lib/telegram/init-data";
import { TelegramConfigSchema, DEFAULT_TELEGRAM } from "@/lib/telegram/config";

const TOKEN = "123456789:AAEhBP0av18Y-test-token-for-unit-tests-only";
const now = Date.UTC(2026, 10, 30, 12, 0, 0);
const user = JSON.stringify({ id: 4242, first_name: "Nova", username: "nova_demo", language_code: "ru" });
const fields = (over: Record<string, string> = {}) => ({ auth_date: String(Math.floor(now / 1000) - 60), query_id: "AAH1", user, start_param: "p_iphone-9-dj1", ...over });

describe("Telegram initData verification", () => {
  it("accepts correctly signed, fresh data and returns the verified user", () => {
    const r = validateInitData(signInitData(fields(), TOKEN), TOKEN, 3600, now);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.user).toMatchObject({ id: 4242, username: "nova_demo" });
      expect(r.startParam).toBe("p_iphone-9-dj1");
    }
  });

  it("rejects a tampered user payload (signature mismatch)", () => {
    const raw = signInitData(fields(), TOKEN);
    const forged = raw.replace(encodeURIComponent('"id":4242'), encodeURIComponent('"id":1'));
    expect(forged).not.toBe(raw);
    expect(validateInitData(forged, TOKEN, 3600, now)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("rejects data signed with another bot's token", () => {
    expect(validateInitData(signInitData(fields(), "999:other-token-xxxxxxxxxxxxxxxxxxxxxxxx"), TOKEN, 3600, now)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("rejects expired and future-dated auth_date", () => {
    expect(validateInitData(signInitData(fields({ auth_date: String(Math.floor(now / 1000) - 7200) }), TOKEN), TOKEN, 3600, now)).toEqual({ ok: false, reason: "expired" });
    expect(validateInitData(signInitData(fields({ auth_date: String(Math.floor(now / 1000) + 600) }), TOKEN), TOKEN, 3600, now)).toEqual({ ok: false, reason: "future" });
  });

  it("rejects missing hash, missing user, bot users and empty input", () => {
    expect(validateInitData("auth_date=1&user=%7B%7D", TOKEN, 3600, now)).toMatchObject({ ok: false, reason: "malformed" });
    const { user: _u, ...noUser } = fields();
    void _u;
    expect(validateInitData(signInitData(noUser, TOKEN), TOKEN, 3600, now)).toEqual({ ok: false, reason: "no_user" });
    expect(validateInitData(signInitData(fields({ user: JSON.stringify({ id: 7, first_name: "B", is_bot: true }) }), TOKEN), TOKEN, 3600, now)).toEqual({ ok: false, reason: "bot_user" });
    expect(validateInitData("", TOKEN)).toEqual({ ok: false, reason: "missing" });
    expect(validateInitData(signInitData(fields(), TOKEN), "", 3600, now)).toEqual({ ok: false, reason: "missing" });
  });

  it("is independent of field order in the query string", () => {
    const raw = signInitData(fields(), TOKEN);
    const reordered = new URLSearchParams([...new URLSearchParams(raw)].reverse()).toString();
    expect(validateInitData(reordered, TOKEN, 3600, now).ok).toBe(true);
  });
});

describe("Telegram config", () => {
  it("defaults are valid and templates carry the demo notice", () => {
    expect(TelegramConfigSchema.parse(DEFAULT_TELEGRAM)).toBeTruthy();
    expect(DEFAULT_TELEGRAM.orderTemplate).toMatch(/DEMONSTRATION/);
    expect(DEFAULT_TELEGRAM.orderTemplate).toContain("{number}");
  });
});
