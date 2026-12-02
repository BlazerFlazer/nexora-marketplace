import { z } from "zod";
import { DEFAULT_TELEGRAM, TelegramConfigSchema } from "../telegram/config";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour");

export const SECTION_KEYS = ["hero", "categories", "trending", "featured", "experience", "deals"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const BrandingSchema = z.object({
  name: z.string().trim().min(2).max(32),
  slogan: z.string().trim().min(2).max(80),
  logoText: z.string().trim().min(1).max(12),
  primary: hex,
  accent: hex,
  highlight: hex,
  defaultTheme: z.enum(["dark", "light"]),
  buttonStyle: z.enum(["pill", "soft", "sharp"]),
});
export type Branding = z.infer<typeof BrandingSchema>;

export const HomepageSchema = z.object({
  heroHeadline: z.string().trim().min(4).max(80),
  heroDescription: z.string().trim().min(4).max(200),
  heroPrimaryCta: z.string().trim().min(2).max(32),
  heroSecondaryCta: z.string().trim().min(2).max(32),
  featuredTitle: z.string().trim().min(2).max(80),
  featuredCopy: z.string().trim().min(2).max(280),
  featuredCategory: z.string().trim().min(2).max(40),
  featuredProductSlugs: z.array(z.string().max(120)).max(12),
  sections: z
    .array(z.object({ key: z.enum(SECTION_KEYS), visible: z.boolean() }))
    .refine((s) => new Set(s.map((x) => x.key)).size === s.length, "Duplicate section"),
});
export type HomepageConfig = z.infer<typeof HomepageSchema>;

export const FooterSchema = z.object({
  about: z.string().trim().min(2).max(300),
  email: z.string().email(),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(120),
  socials: z.array(z.object({ label: z.string().max(20), href: z.string().url() })).max(6),
});
export type FooterConfig = z.infer<typeof FooterSchema>;

export const RatesSchema = z.object({
  UZS: z.number().positive().max(1_000_000),
  EUR: z.number().positive().max(100),
  updatedNote: z.string().max(120),
});
export type Rates = z.infer<typeof RatesSchema>;

export const DEFAULT_BRANDING: Branding = {
  name: "NEXORA",
  slogan: "Shopping Beyond Ordinary.",
  logoText: "NX",
  primary: "#8B5CF6",
  accent: "#A3FF78",
  highlight: "#528BFF",
  defaultTheme: "dark",
  buttonStyle: "pill",
};

export const DEFAULT_HOMEPAGE: HomepageConfig = {
  heroHeadline: "THE FUTURE OF SHOPPING IS HERE.",
  heroDescription: "Discover a new way to explore, experience, and shop.",
  heroPrimaryCta: "Explore Marketplace",
  heroSecondaryCta: "Discover Collections",
  featuredTitle: "Quiet Power",
  featuredCopy:
    "A study in restraint: objects that earn their place on the desk, in the bag, on the wrist. Curated from this week's catalog sync.",
  featuredCategory: "accessories",
  featuredProductSlugs: [],
  sections: SECTION_KEYS.map((key) => ({ key, visible: true })),
};

export const DEFAULT_FOOTER: FooterConfig = {
  about:
    "NEXORA is a demonstration marketplace exploring how shopping could feel. Product data comes from public sample APIs; nothing here can be bought.",
  email: "hello@nexora.demo",
  phone: "+998 00 000 00 00 (demo)",
  address: "Demo Studio, Tashkent",
  socials: [
    { label: "GitHub", href: "https://github.com" },
    { label: "Dribbble", href: "https://dribbble.com" },
    { label: "Behance", href: "https://www.behance.net" },
  ],
};

export const DEFAULT_RATES: Rates = { UZS: 12650, EUR: 0.92, updatedNote: "Demonstration rates — not live quotes" };

export const StickmanSchema = z.object({
  enabled: z.boolean(),
  maxActive: z.number().int().min(0).max(8),
  color: hex,
  size: z.number().min(0.6).max(1.8),
  speed: z.number().min(0.4).max(2.5),
  detectionRadius: z.number().int().min(60).max(300),
  idleFrequency: z.number().min(0).max(1),
  intensity: z.number().min(0.2).max(2),
  mobileMode: z.enum(["tap", "reduced", "off"]),
  cartInteractions: z.boolean(),
  checkoutInteractions: z.boolean(),
  wishlistInteractions: z.boolean(),
  loadingInteractions: z.boolean(),
  accessory: z.enum(["none", "santa", "scarf", "party", "sunglasses"]),
});
export type StickmanSettings = z.infer<typeof StickmanSchema>;

export const DEFAULT_STICKMEN: StickmanSettings = {
  enabled: true,
  maxActive: 3,
  color: "#F5F5F7",
  size: 1,
  speed: 1,
  detectionRadius: 150,
  idleFrequency: 0.5,
  intensity: 1,
  mobileMode: "tap",
  cartInteractions: true,
  checkoutInteractions: true,
  wishlistInteractions: true,
  loadingInteractions: true,
  accessory: "none",
};

export const CONFIG_SCHEMAS = {
  branding: BrandingSchema,
  homepage: HomepageSchema,
  footer: FooterSchema,
  rates: RatesSchema,
  telegram: TelegramConfigSchema,
} as const;
export type ConfigKey = keyof typeof CONFIG_SCHEMAS;
export const CONFIG_DEFAULTS = {
  branding: DEFAULT_BRANDING,
  homepage: DEFAULT_HOMEPAGE,
  footer: DEFAULT_FOOTER,
  rates: DEFAULT_RATES,
  telegram: DEFAULT_TELEGRAM,
};
