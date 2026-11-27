import { route } from "@/lib/api";
import { cartView, resolveCart } from "@/server/cart";

export const GET = route(async (req) => {
  const d = req.nextUrl.searchParams.get("delivery");
  const delivery = d === "EXPRESS" || d === "PICKUP" ? d : "STANDARD";
  return cartView(await resolveCart(false), delivery);
});
