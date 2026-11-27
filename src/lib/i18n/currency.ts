export const CURRENCIES = ["USD", "UZS", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface DemoRates {
  UZS: number;
  EUR: number;
}

export function isCurrency(v: unknown): v is Currency {
  return typeof v === "string" && (CURRENCIES as readonly string[]).includes(v);
}

/** Catalog prices are stored in USD. Other currencies are display-only conversions at demo rates. */
export function formatMoney(usd: number | string, currency: Currency, rates: DemoRates, locale = "en"): string {
  const n = typeof usd === "string" ? Number(usd) : usd;
  const value = currency === "USD" ? n : n * rates[currency];
  const intlLocale = locale === "ru" ? "ru-RU" : locale === "uz" ? "uz-UZ" : "en-US";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "UZS" ? 0 : 2,
    minimumFractionDigits: currency === "UZS" ? 0 : 2,
  }).format(value);
}
