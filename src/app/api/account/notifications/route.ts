import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";

export const GET = route(async () => {
  const user = await requireUser();
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.notification.count({ where: { userId: user.id, read: false } }),
  ]);
  return { items, unread };
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const { id } = await body(req, z.object({ id: z.string().max(40).optional() }));
  await db.notification.updateMany({ where: { userId: user.id, ...(id ? { id } : {}) }, data: { read: true } });
  return { ok: true };
});
