import { body, route } from "@/lib/api";
import { CartMutationSchema } from "@/lib/validation";
import { cartView, resolveCart, setCartItem } from "@/server/cart";
import { track } from "@/server/analytics";
import { getUser } from "@/lib/auth/session";

export const POST = route(async (req) => {
  const { productId, quantity, mode } = await body(req, CartMutationSchema);
  await setCartItem(productId, quantity, mode);
  if (mode === "add" && quantity > 0) await track({ type: "add_to_cart", productId, userId: (await getUser())?.id });
  return cartView(await resolveCart(false));
});
