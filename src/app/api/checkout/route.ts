import { body, route } from "@/lib/api";
import { CheckoutSchema } from "@/lib/validation";
import { clientIp, getGuestToken, getUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security";
import { placeOrder } from "@/server/orders";

export const POST = route(async (req) => {
  await rateLimit(`checkout:${await clientIp()}`, 15, 10 * 60_000);
  const input = await body(req, CheckoutSchema);
  const user = await getUser();
  const guest = user ? null : await getGuestToken(false);
  return placeOrder(input, user, guest);
});
