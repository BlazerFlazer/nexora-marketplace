import type { Metadata } from "next";
import { WishlistClient } from "@/components/shop/wishlist-client";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return <WishlistClient />;
}
