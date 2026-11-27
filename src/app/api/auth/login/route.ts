import { body, route } from "@/lib/api";
import { LoginSchema } from "@/lib/validation";
import { createSession } from "@/lib/auth/session";
import { applyUserPrefs, checkCredentials } from "@/server/auth";
import { mergeGuestCart } from "@/server/cart";

export const POST = route(async (req) => {
  const { email, password } = await body(req, LoginSchema);
  const user = await checkCredentials(email, password, "customer");
  await createSession(user.id, "customer");
  await mergeGuestCart(user.id);
  await applyUserPrefs(user);
  return { ok: true, user: { id: user.id, name: user.name } };
});
