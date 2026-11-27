import type { Metadata } from "next";
import { CartPageClient } from "@/components/shop/cart-page";
import { trending } from "@/server/catalog";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const recs = await trending(10).catch(() => []);
  return <CartPageClient recommendations={recs} />;
}
