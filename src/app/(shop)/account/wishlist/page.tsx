import { WishlistClient } from "@/components/shop/wishlist-client";

export default function AccountWishlist() {
  return (
    <div>
      <h1 className="mb-8 font-display text-4xl font-bold tracking-[-0.04em]">Wishlist</h1>
      <WishlistClient embedded />
    </div>
  );
}
