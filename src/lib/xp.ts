/** NEXORA XP — playful, optional, and explicitly worthless in money terms. */

export function levelFor(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(xp, 0) / 50)) + 1;
}
export function xpForLevel(level: number): number {
  return 50 * (level - 1) ** 2;
}
export function levelProgress(xp: number) {
  const level = levelFor(xp);
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  return { level, current: xp - floor, needed: ceil - floor, pct: Math.round(((xp - floor) / (ceil - floor)) * 100) };
}

export interface AchievementDef {
  key: string;
  name: string;
  description: string;
  icon: string;
  xp: number;
  hidden?: boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: "first-explorer", name: "First Explorer", description: "Explore three different categories.", icon: "Compass", xp: 30 },
  { key: "wishlist-architect", name: "Wishlist Architect", description: "Save five products to your wishlist.", icon: "Heart", xp: 40 },
  { key: "tech-enthusiast", name: "Tech Enthusiast", description: "Explore Electronics, Smartphones and Gaming.", icon: "Cpu", xp: 40 },
  { key: "smart-shopper", name: "Smart Shopper", description: "Compare products side by side.", icon: "Scale", xp: 30 },
  { key: "first-demo-order", name: "First Demo Order", description: "Complete your first demonstration checkout.", icon: "PackageCheck", xp: 60 },
  { key: "category-master", name: "Category Master", description: "Explore all twelve categories.", icon: "LayoutGrid", xp: 100 },
  { key: "stickman-hunter", name: "Stickman Hunter", description: "Discover three hidden stickman interactions.", icon: "PersonStanding", xp: 75, hidden: true },
  { key: "nexora-pioneer", name: "NEXORA Pioneer", description: "Complete your profile and reach level 3.", icon: "Rocket", xp: 80 },
];

export const XP_RULES = {
  category_explore: 10,
  wishlist_add: 5,
  collection_discover: 15,
  compare: 10,
  profile_complete: 50,
  stickman_discover: 25,
} as const;
export type XpKind = keyof typeof XP_RULES | "first_order" | "order" | "achievement" | "admin_adjust";

export interface XpFacts {
  categories: string[];
  wishlistCount: number;
  compares: number;
  orders: number;
  stickmen: number;
  profileComplete: boolean;
  xp: number;
}

/** Pure rule evaluation — returns achievement keys the facts satisfy. */
export function earnedAchievements(f: XpFacts): string[] {
  const out: string[] = [];
  if (f.categories.length >= 3) out.push("first-explorer");
  if (f.wishlistCount >= 5) out.push("wishlist-architect");
  if (["electronics", "smartphones", "gaming"].every((c) => f.categories.includes(c))) out.push("tech-enthusiast");
  if (f.compares >= 1) out.push("smart-shopper");
  if (f.orders >= 1) out.push("first-demo-order");
  if (f.categories.length >= 12) out.push("category-master");
  if (f.stickmen >= 3) out.push("stickman-hunter");
  if (f.profileComplete && levelFor(f.xp) >= 3) out.push("nexora-pioneer");
  return out;
}
