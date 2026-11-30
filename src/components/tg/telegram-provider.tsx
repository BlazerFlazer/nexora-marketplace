"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { getWebApp, type TelegramWebApp } from "@/lib/telegram/webapp";
import { useApp } from "@/components/providers/app-context";
import type { TelegramConfig } from "@/lib/telegram/config";

type AuthState = "pending" | "ok" | "error" | "browser";
type Haptic = "light" | "medium" | "heavy" | "success" | "error" | "warning" | "select";

interface MainAction {
  text: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "mint" | "ink";
}

interface TgCtx {
  wa: TelegramWebApp | null;
  inTelegram: boolean;
  auth: AuthState;
  authError: string | null;
  platform: string;
  cfg: TelegramConfig["miniApp"];
  botUsername: string | null;
  haptic: (h: Haptic) => void;
  setMainAction: (a: MainAction | null) => void;
  mainAction: MainAction | null;
  setClosingConfirmation: (on: boolean) => void;
  share: (opts: { startParam?: string; text: string; webPath?: string }) => void;
}

const Ctx = createContext<TgCtx | null>(null);

/**
 * Bootstraps the Telegram Mini App: SDK init, theme, viewport & safe areas, BackButton, MainButton,
 * haptics, closing confirmation, deep links and secure sign-in (raw initData → server verification).
 * Outside Telegram it degrades to a normal mobile web experience ("browser" mode).
 */
export function TelegramProvider({ children, cfg, botUsername, serverTelegramLinked }: { children: ReactNode; cfg: TelegramConfig["miniApp"]; botUsername: string | null; serverTelegramLinked: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { setPrefs, prefs } = useApp();
  const [wa, setWa] = useState<TelegramWebApp | null>(null);
  const [checked, setChecked] = useState(false);
  const [auth, setAuth] = useState<AuthState>("pending");
  const [authError, setAuthError] = useState<string | null>(null);
  const [mainAction, setMainAction] = useState<MainAction | null>(null);
  const deepLinked = useRef(false);

  // 1) Wait for the SDK script (loaded by the layout) and initialise.
  useEffect(() => {
    let tries = 0;
    const id = setInterval(() => {
      tries++;
      const app = getWebApp();
      if (app || tries > 30 || (typeof window !== "undefined" && window.Telegram?.WebApp && !window.Telegram.WebApp.initData)) {
        clearInterval(id);
        if (app) {
          app.ready();
          app.expand();
          app.disableVerticalSwipes?.();
          setWa(app);
        } else setAuth("browser");
        setChecked(true);
      }
    }, 100);
    return () => clearInterval(id);
  }, []);

  // 2) Theme + safe areas + viewport.
  useEffect(() => {
    if (!wa) return;
    const apply = () => {
      const theme = cfg.defaultTheme === "telegram" ? wa.colorScheme : cfg.defaultTheme;
      if (theme !== prefs.theme) setPrefs({ theme });
      const bg = theme === "dark" ? "#08090D" : "#F4F3EF";
      try {
        wa.setHeaderColor(bg);
        wa.setBackgroundColor(bg);
        wa.setBottomBarColor?.(bg);
      } catch {}
      const root = document.documentElement.style;
      const s = wa.safeAreaInset ?? { top: 0, bottom: 0, left: 0, right: 0 };
      const c = wa.contentSafeAreaInset ?? { top: 0, bottom: 0, left: 0, right: 0 };
      root.setProperty("--tg-safe-top", `${s.top + c.top}px`);
      root.setProperty("--tg-safe-bottom", `${s.bottom + c.bottom}px`);
      root.setProperty("--tg-vh", `${wa.viewportStableHeight || window.innerHeight}px`);
    };
    apply();
    for (const ev of ["themeChanged", "safeAreaChanged", "contentSafeAreaChanged", "viewportChanged"]) wa.onEvent(ev, apply);
    return () => {
      for (const ev of ["themeChanged", "safeAreaChanged", "contentSafeAreaChanged", "viewportChanged"]) wa.offEvent(ev, apply);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wa, cfg.defaultTheme]);

  // 3) Secure sign-in: send ONLY the raw signed initData; the server verifies it.
  useEffect(() => {
    if (!wa) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/telegram/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ initData: wa.initData }) });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setAuth("error");
          setAuthError((data as { error?: string }).error ?? "Sign-in failed");
          return;
        }
        setAuth("ok");
        qc.invalidateQueries();
        if (!serverTelegramLinked) router.refresh();
        // Deep links (navigation only — never used for authentication).
        const sp = wa.initDataUnsafe.start_param ?? "";
        if (!deepLinked.current && sp) {
          deepLinked.current = true;
          if (sp.startsWith("p_")) router.push(`/tg/product/${sp.slice(2).replace(/[^a-z0-9-]/gi, "")}`);
          else if (sp.startsWith("c_")) router.push(`/tg/catalog?category=${sp.slice(2).replace(/[^a-z0-9-]/gi, "")}`);
          else if (sp === "cart") router.push("/tg/cart");
          else if (sp === "orders") router.push("/tg/profile");
        }
      } catch {
        if (!cancelled) {
          setAuth("error");
          setAuthError("Network error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wa]);

  // 4) Native BackButton on every screen except the Mini App home.
  useEffect(() => {
    if (!wa) return;
    const back = () => (window.history.length > 1 ? router.back() : router.push("/tg"));
    if (pathname !== "/tg") {
      wa.BackButton.show();
      wa.BackButton.onClick(back);
    } else wa.BackButton.hide();
    return () => wa.BackButton.offClick(back);
  }, [wa, pathname, router]);

  // 5) Native MainButton mirrors the current screen's primary action.
  useEffect(() => {
    if (!wa) return;
    const mb = wa.MainButton;
    if (!mainAction) {
      mb.hide();
      return;
    }
    const isDark = document.documentElement.dataset.theme !== "light";
    mb.setParams({
      text: mainAction.text,
      color: mainAction.tone === "ink" ? (isDark ? "#F5F5F7" : "#0C0D12") : "#A3FF78",
      text_color: mainAction.tone === "ink" ? (isDark ? "#08090D" : "#FFFFFF") : "#08090D",
      is_active: !mainAction.disabled,
      is_visible: true,
    });
    if (mainAction.loading) mb.showProgress(false);
    else mb.hideProgress();
    const click = () => mainAction.onClick();
    mb.onClick(click);
    return () => {
      mb.offClick(click);
    };
  }, [wa, mainAction]);

  const haptic = useCallback(
    (h: Haptic) => {
      if (!wa || !cfg.haptics) return;
      try {
        if (h === "success" || h === "error" || h === "warning") wa.HapticFeedback.notificationOccurred(h);
        else if (h === "select") wa.HapticFeedback.selectionChanged();
        else wa.HapticFeedback.impactOccurred(h);
      } catch {}
    },
    [wa, cfg.haptics],
  );

  const setClosingConfirmation = useCallback(
    (on: boolean) => {
      if (!wa) return;
      if (on) wa.enableClosingConfirmation();
      else wa.disableClosingConfirmation();
    },
    [wa],
  );

  const share = useCallback(
    ({ startParam, text, webPath }: { startParam?: string; text: string; webPath?: string }) => {
      const tgLink = botUsername ? `https://t.me/${botUsername}${startParam ? `?startapp=${encodeURIComponent(startParam)}` : ""}` : null;
      const url = tgLink ?? `${window.location.origin}${webPath ?? "/tg"}`;
      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
      if (wa) wa.openTelegramLink(shareUrl);
      else if (navigator.share) void navigator.share({ title: "NEXORA", text, url }).catch(() => {});
      else window.open(shareUrl, "_blank", "noopener");
    },
    [wa, botUsername],
  );

  const value = useMemo<TgCtx>(
    () => ({ wa, inTelegram: !!wa, auth: checked ? auth : "pending", authError, platform: wa?.platform ?? "web", cfg, botUsername, haptic, setMainAction, mainAction, setClosingConfirmation, share }),
    [wa, checked, auth, authError, cfg, botUsername, haptic, mainAction, setClosingConfirmation, share],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTg(): TgCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTg outside TelegramProvider");
  return c;
}

/** Registers the screen's primary action (native MainButton in Telegram, floating CTA in browsers). */
export function useMainAction(action: MainAction | null, deps: unknown[]) {
  const { setMainAction } = useTg();
  useEffect(() => {
    setMainAction(action);
    return () => setMainAction(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
