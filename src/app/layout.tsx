import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Manrope } from "next/font/google";
import { getPrefs } from "@/lib/prefs.server";
import { getConfig } from "@/lib/config/site";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

const display = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin", "latin-ext"], display: "swap" });
const body = Manrope({ variable: "--font-manrope", subsets: ["latin", "cyrillic", "latin-ext"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const b = await getConfig("branding");
  const base = process.env.AUTH_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(base),
    title: { default: `${b.name} — ${b.slogan}`, template: `%s · ${b.name}` },
    description: "An interactive 3D demonstration marketplace. Explore, compare and check out — no real payments or deliveries.",
    applicationName: b.name,
    openGraph: { type: "website", siteName: b.name, title: `${b.name} — ${b.slogan}`, description: "A demonstration marketplace. Nothing here can be bought." },
    twitter: { card: "summary_large_image" },
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#08090D" },
    { media: "(prefers-color-scheme: light)", color: "#F4F3EF" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const prefs = await getPrefs();
  const branding = await getConfig("branding");
  const brandVars = { "--violet": branding.primary, "--mint": branding.accent, "--blue": branding.highlight } as React.CSSProperties;
  return (
    <html
      lang={prefs.locale}
      data-theme={prefs.theme}
      data-motion={prefs.motion}
      data-buttons={branding.buttonStyle}
      className={`${display.variable} ${body.variable} antialiased`}
      style={prefs.theme === "dark" ? brandVars : undefined}
      suppressHydrationWarning
    >
      <body className="grain min-h-dvh">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
