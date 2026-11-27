import { z } from "zod";
import { body, HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { awardXp } from "@/server/xp";
import { XP_RULES } from "@/lib/xp";

const AddressSchema = z.object({
  label: z.string().trim().min(1).max(30),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(5).max(30).regex(/^[+0-9 ()-]+$/),
  line: z.string().trim().min(2).max(120),
  city: z.string().trim().min(1).max(60),
  country: z.string().trim().min(1).max(60),
  postalCode: z.string().trim().min(1).max(16),
  isDefault: z.boolean().default(false),
});

export const GET = route(async () => {
  const user = await requireUser();
  return db.demoAddress.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const data = await body(req, AddressSchema);
  if ((await db.demoAddress.count({ where: { userId: user.id } })) >= 10) throw new HttpError(422, "Up to 10 demo addresses");
  if (data.isDefault) await db.demoAddress.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  const addr = await db.demoAddress.create({ data: { ...data, userId: user.id } });
  const xp = await awardXp(user.id, "profile_complete", "profile", XP_RULES.profile_complete);
  return { address: addr, xp };
});

export const DELETE = route(async (req) => {
  const user = await requireUser();
  const id = req.nextUrl.searchParams.get("id") ?? "";
  // Scoped by userId: prevents deleting another user's address by guessing its id (IDOR).
  const res = await db.demoAddress.deleteMany({ where: { id, userId: user.id } });
  if (res.count === 0) throw new HttpError(404, "Address not found");
  return { ok: true };
});
