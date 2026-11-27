"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { translate, type DictKey } from "@/lib/i18n/dictionaries";
import { formatMoney, type DemoRates } from "@/lib/i18n/currency";
import { PREFS_COOKIE, serializePrefs, type Prefs } from "@/lib/prefs";
import type { StickmanSettings, Branding } from "@/lib/config/schema";

export interface ClientUser {
  id: string;
  name: string;
  email: string;
  xp: number;
}

interface Ctx {
  prefs: Prefs;
  setPrefs: (patch: Partial<Prefs>) => void;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  money: (usd: number | string) => string;
  rates: DemoRates;
  stickmen: StickmanSettings;
  branding: Branding;
  user: ClientUser | null;
  reducedMotion: boolean;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({
  children,
  initialPrefs,
  rates,
  stickmen,
  branding,
  user,
}: {
  children: ReactNode;
  initialPrefs: Prefs;
  rates: DemoRates;
  stickmen: StickmanSettings;
  branding: Branding;
  user: ClientUser | null;
}) {
  const router = useRouter();
  const [prefs, setState] = useState(initialPrefs);

  const setPrefs = useCallback(
    (patch: Partial<Prefs>) => {
      setState((prev) => {
        const next = { ...prev, ...patch };
        document.cookie = `${PREFS_COOKIE}=${serializePrefs(next)}; path=/; max-age=31536000; samesite=lax`;
        const html = document.documentElement;
        html.dataset.theme = next.theme;
        html.dataset.motion = next.motion;
        html.lang = next.locale;
        if (user) {
          void fetch("/api/account/prefs", {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(next),
          });
        }
        if (patch.locale || patch.currency) router.refresh();
        return next;
      });
    },
    [router, user],
  );

  const value = useMemo<Ctx>(() => {
    const systemReduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    return {
      prefs,
      setPrefs,
      t: (key, vars) => translate(prefs.locale, key, vars),
      money: (usd) => formatMoney(usd, prefs.currency, rates, prefs.locale),
      rates,
      stickmen,
      branding,
      user,
      reducedMotion: prefs.motion === "reduced" || !!systemReduced,
    };
  }, [prefs, setPrefs, rates, stickmen, branding, user]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp outside AppProvider");
  return ctx;
}
export const useT = () => useApp().t;
export const useMoney = () => useApp().money;
