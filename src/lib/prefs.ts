import { z } from "zod";

export const PREFS_COOKIE = "nx_prefs";

export const PrefsSchema = z.object({
  locale: z.enum(["en", "ru", "uz"]).catch("en"),
  currency: z.enum(["USD", "UZS", "EUR"]).catch("USD"),
  theme: z.enum(["dark", "light"]).catch("dark"),
  motion: z.enum(["full", "reduced"]).catch("full"),
  stickmen: z.boolean().catch(true),
});
export type Prefs = z.infer<typeof PrefsSchema>;

export const DEFAULT_PREFS: Prefs = { locale: "en", currency: "USD", theme: "dark", motion: "full", stickmen: true };

export function parsePrefs(raw: string | undefined, fallbackTheme: "dark" | "light" = "dark"): Prefs {
  if (!raw) return { ...DEFAULT_PREFS, theme: fallbackTheme };
  try {
    return PrefsSchema.parse(JSON.parse(decodeURIComponent(raw)));
  } catch {
    return { ...DEFAULT_PREFS, theme: fallbackTheme };
  }
}

export function serializePrefs(p: Prefs): string {
  return encodeURIComponent(JSON.stringify(p));
}
