import { getUser } from "@/lib/auth/session";
import { getActiveBanners, getConfig, getStickmanSettings } from "@/lib/config/site";
import { getPrefs } from "@/lib/prefs.server";
import { AppProvider } from "@/components/providers/app-context";
import { Header } from "@/components/shop/header";
import { Footer } from "@/components/shop/footer";
import { MobileNav } from "@/components/shop/mobile-nav";
import { CartDrawer } from "@/components/shop/cart-drawer";
import { SearchOverlay } from "@/components/shop/search-overlay";
import { QuickView } from "@/components/shop/quick-view";
import { Choreography } from "@/components/motion/choreography";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { StickmanLayer } from "@/stickmen/StickmanLayer";

export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [user, prefs, rates, stickmen, branding, footer, banners] = await Promise.all([
    getUser(),
    getPrefs(),
    getConfig("rates"),
    getStickmanSettings(),
    getConfig("branding"),
    getConfig("footer"),
    getActiveBanners(),
  ]);
  return (
    <AppProvider
      initialPrefs={prefs}
      rates={rates}
      stickmen={stickmen}
      branding={branding}
      user={user ? { id: user.id, name: user.name, email: user.email, xp: user.xp } : null}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-mint focus:px-4 focus:py-2 focus:text-on-accent">
        Skip to content
      </a>
      <SmoothScroll />
      <Header banners={banners.map((b) => ({ id: b.id, message: b.message, href: b.href, tone: b.tone }))} />
      <main id="main" className="relative min-h-[70vh] pb-24 lg:pb-0">
        {children}
      </main>
      <Footer config={footer} branding={branding} />
      <MobileNav />
      <CartDrawer />
      <SearchOverlay />
      <QuickView />
      <Choreography />
      <StickmanLayer />
    </AppProvider>
  );
}
