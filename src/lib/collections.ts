/** Editorial collections: rule-based selections over the synced catalog (not hand-faked products). */
export interface CollectionDef {
  slug: "quiet-power" | "night-shift" | "weekend-reset" | "glow-ritual";
  title: string;
  kicker: string;
  copy: string;
  categories: string[];
  minRating?: number;
  accent: string;
}

export const COLLECTIONS: CollectionDef[] = [
  { slug: "quiet-power", title: "Quiet Power", kicker: "Objects that earn their place", copy: "Watches, bags and tools with nothing to prove. Top-rated accessories and electronics.", categories: ["accessories", "electronics"], minRating: 4, accent: "#8B5CF6" },
  { slug: "night-shift", title: "Night Shift", kicker: "After-hours setups", copy: "Phones, screens and the gear that keeps the late session going.", categories: ["smartphones", "gaming", "electronics"], accent: "#528BFF" },
  { slug: "weekend-reset", title: "Weekend Reset", kicker: "Move, cook, unwind", copy: "Sport, kitchen and home pieces for two slow days.", categories: ["sports", "home-living", "groceries"], accent: "#A3FF78" },
  { slug: "glow-ritual", title: "Glow Ritual", kicker: "Skin, scent, signature", copy: "Beauty and fragrance picks rated by the people who used them.", categories: ["beauty", "fragrances"], accent: "#E879F9" },
];

export function collection(slug: string) {
  return COLLECTIONS.find((c) => c.slug === slug);
}
