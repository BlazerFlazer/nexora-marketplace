import { z } from "zod";
import { body, route } from "@/lib/api";
import { emailSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/security";
import { clientIp } from "@/lib/auth/session";

/** Demo newsletter: validates and acknowledges, but deliberately stores and sends nothing. */
export const POST = route(async (req) => {
  await rateLimit(`newsletter:${await clientIp()}`, 5, 60_000);
  await body(req, z.object({ email: emailSchema }));
  return { ok: true, stored: false, note: "Demo mode — no email is stored or sent." };
});
