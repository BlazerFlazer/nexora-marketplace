import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { getUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getConfig, getStickmanSettings } from "@/lib/config/site";
import { getPrefs } from "@/lib/prefs.server";
import { AppProvider } from "@/components/providers/app-context";
import { TelegramProvider } from "@/components/tg/telegram-provider";
import { TgShell } from "@/components/tg/shell";

export const metadata: Metadata = {
  title: "NEXORA Mini App",
  description: "NEXORA inside Telegram — a demonstration marketplace. No real payments.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };
export const dynamic = "force-dynamic";

export default async function TelegramLayout({ children }: LayoutProps<"/tg">) {
  const [user, prefs, rates, stickmen, branding, tgCfg] = await Promise.all([getUser(), getPrefs(), getConfig("rates"), getStickmanSettings(), getConfig("branding"), getConfig("telegram")]);
  const linked = user ? !!(await db.user.findUnique({ where: { id: user.id }, select: { telegramId: true } }))?.telegramId : false;
  // Mobile-tuned Living World: fewer, smaller figures, honouring the Mini App setting.
  const tgStickmen = { ...stickmen, enabled: stickmen.enabled && tgCfg.miniApp.showStickmen, maxActive: Math.min(stickmen.maxActive, 2), size: Math.min(stickmen.size, 0.9) };
  return (
    <>
      {/* Official Telegram Mini Apps SDK */}
      <Script src="https://telegram.org/js/telegram-web-app.js?59" strategy="afterInteractive" />
      <AppProvider initialPrefs={prefs} rates={rates} stickmen={tgStickmen} branding={branding} user={user ? { id: user.id, name: user.name, email: user.email, xp: user.xp } : null}>
        <TelegramProvider cfg={tgCfg.miniApp} botUsername={process.env.TELEGRAM_BOT_USERNAME?.trim() || null} serverTelegramLinked={linked}>
          <TgShell>{children}</TgShell>
        </TelegramProvider>
      </AppProvider>
    </>
  );
}
