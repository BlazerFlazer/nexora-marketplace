import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { PREFS_COOKIE, parsePrefs, type Prefs } from "./prefs";
import { getConfig } from "./config/site";
import { translate, type DictKey } from "./i18n/dictionaries";
import { formatMoney } from "./i18n/currency";

export const getPrefs = cache(async (): Promise<Prefs> => {
  const branding = await getConfig("branding");
  return parsePrefs((await cookies()).get(PREFS_COOKIE)?.value, branding.defaultTheme);
});

/** Server-side translator + money formatter bound to the visitor's preferences. */
export const getI18n = cache(async () => {
  const prefs = await getPrefs();
  const rates = await getConfig("rates");
  return {
    prefs,
    t: (key: DictKey, vars?: Record<string, string | number>) => translate(prefs.locale, key, vars),
    money: (usd: number | string) => formatMoney(usd, prefs.currency, rates, prefs.locale),
  };
});
