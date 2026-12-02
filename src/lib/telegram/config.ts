import { z } from "zod";

/** Bot + Mini App configuration, stored in SiteConfiguration("telegram") and edited in /admin/telegram. */
export const TelegramConfigSchema = z.object({
  welcomeMessage: z.string().trim().min(10).max(1500),
  aboutText: z.string().trim().min(10).max(1500),
  supportText: z.string().trim().min(10).max(1500),
  /** Public support contact shown in /support, e.g. "nexora_support" (no @). Optional. */
  supportUsername: z.string().trim().regex(/^[A-Za-z0-9_]{0,32}$/).default(""),
  menuButtonText: z.string().trim().min(1).max(32),
  shortDescription: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(512),
  orderTemplate: z.string().trim().min(10).max(1000),
  notifications: z.object({
    newOrder: z.boolean(),
    newUser: z.boolean(),
    cancellation: z.boolean(),
    errors: z.boolean(),
    syncFailures: z.boolean(),
    customerOrderUpdates: z.boolean(),
  }),
  miniApp: z.object({
    defaultTheme: z.enum(["telegram", "dark", "light"]),
    showStickmen: z.boolean(),
    show3dHero: z.boolean(),
    showPromotions: z.boolean(),
    showRecentlyViewed: z.boolean(),
    showCollections: z.boolean(),
    haptics: z.boolean(),
  }),
});
export type TelegramConfig = z.infer<typeof TelegramConfigSchema>;

export const DEFAULT_TELEGRAM: TelegramConfig = {
  welcomeMessage:
    "<b>Welcome to NEXORA.</b>\nYour next-generation shopping experience starts here.\n\nExplore products, discover collections, and enjoy a completely new way to shop.\n\n<i>Demonstration store — no real payments or deliveries.</i>",
  aboutText:
    "<b>NEXORA</b> — Shopping Beyond Ordinary.\nAn interactive 3D demonstration marketplace with a living interface. Product data comes from public sample APIs; nothing here can be bought or shipped.",
  supportText:
    "Need help? Describe your question in a message to our support contact below. For demo orders, include your order number (NX-…). We never ask for card details or passwords.",
  supportUsername: "",
  menuButtonText: "Open NEXORA",
  shortDescription: "NEXORA — an interactive 3D demo marketplace. No real payments.",
  description:
    "Shop inside Telegram: browse a living 3D marketplace, save favourites and complete demonstration checkouts. Demo only — no real payments or deliveries.",
  orderTemplate:
    "✅ <b>Demo order {number} confirmed</b>\n{items}\n\nTotal (not charged): <b>{total}</b>\n\n<i>DEMONSTRATION MODE — no real payment was taken and nothing will be delivered.</i>",
  notifications: { newOrder: true, newUser: true, cancellation: true, errors: true, syncFailures: true, customerOrderUpdates: true },
  miniApp: { defaultTheme: "telegram", showStickmen: true, show3dHero: true, showPromotions: true, showRecentlyViewed: true, showCollections: true, haptics: true },
};

export const BOT_COMMANDS = [
  { command: "start", description: "Welcome & open the marketplace" },
  { command: "shop", description: "Open the NEXORA Mini App" },
  { command: "catalog", description: "Browse the product catalog" },
  { command: "cart", description: "Your cart summary" },
  { command: "orders", description: "Recent demo orders" },
  { command: "profile", description: "Profile and NEXORA XP" },
  { command: "help", description: "All commands" },
  { command: "support", description: "Contact support" },
  { command: "about", description: "About NEXORA" },
] as const;
