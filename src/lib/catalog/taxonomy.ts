/**
 * NEXORA's 12 storefront categories and how external provider categories map onto them.
 * Availability and counts are computed from whatever products the providers actually return;
 * a category with zero imported products is shown as "awaiting stock", never padded with fakes.
 */
export interface CategoryDef {
  slug: string;
  name: string;
  description: string;
  accent: string;
  /** lucide icon name used by the category card */
  icon: string;
}

export const CATEGORIES: CategoryDef[] = [
  { slug: "electronics", name: "Electronics", description: "Laptops, tablets and the tools you think with.", accent: "#528BFF", icon: "Cpu" },
  { slug: "fashion", name: "Fashion", description: "Cuts, layers and shoes with intent.", accent: "#F472B6", icon: "Shirt" },
  { slug: "smartphones", name: "Smartphones", description: "Pocket-sized flagships.", accent: "#8B5CF6", icon: "Smartphone" },
  { slug: "beauty", name: "Beauty", description: "Skin, colour and daily rituals.", accent: "#FB7185", icon: "Sparkles" },
  { slug: "home-living", name: "Home & Living", description: "Kitchen, décor and quiet comfort.", accent: "#F59E0B", icon: "Lamp" },
  { slug: "furniture", name: "Furniture", description: "Pieces built to stay.", accent: "#D6A26B", icon: "Armchair" },
  { slug: "groceries", name: "Groceries", description: "Pantry staples and fresh picks.", accent: "#A3FF78", icon: "Apple" },
  { slug: "sports", name: "Sports", description: "Gear for moving well.", accent: "#22D3EE", icon: "Dumbbell" },
  { slug: "accessories", name: "Accessories", description: "Watches, bags, jewellery and shades.", accent: "#C084FC", icon: "Watch" },
  { slug: "automotive", name: "Automotive", description: "Machines with a pulse.", accent: "#F87171", icon: "Car" },
  { slug: "gaming", name: "Gaming", description: "Controllers, consoles and play.", accent: "#34D399", icon: "Gamepad2" },
  { slug: "fragrances", name: "Fragrances", description: "Scent as signature.", accent: "#E879F9", icon: "Flower2" },
];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);

const PROVIDER_MAP: Record<string, string> = {
  // dummyjson
  laptops: "electronics",
  tablets: "electronics",
  "mens-shirts": "fashion",
  "mens-shoes": "fashion",
  tops: "fashion",
  "womens-dresses": "fashion",
  "womens-shoes": "fashion",
  smartphones: "smartphones",
  beauty: "beauty",
  "skin-care": "beauty",
  "home-decoration": "home-living",
  "kitchen-accessories": "home-living",
  furniture: "furniture",
  groceries: "groceries",
  "sports-accessories": "sports",
  "mobile-accessories": "accessories",
  "mens-watches": "accessories",
  "womens-watches": "accessories",
  "womens-bags": "accessories",
  "womens-jewellery": "accessories",
  sunglasses: "accessories",
  vehicle: "automotive",
  motorcycle: "automotive",
  fragrances: "fragrances",
  // fakestoreapi
  electronics: "electronics",
  "men's clothing": "fashion",
  "women's clothing": "fashion",
  jewelery: "accessories",
};

const GAMING = /\b(playstation|ps5|xbox|nintendo|gamepad|game controller|gaming)\b/i;

export function mapCategory(providerCategory: string, title: string): string {
  if (GAMING.test(title)) return "gaming";
  return PROVIDER_MAP[providerCategory.toLowerCase()] ?? "accessories";
}

export function categoryDef(slug: string): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}
