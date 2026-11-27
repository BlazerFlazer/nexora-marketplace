import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";

export const GET = adminRoute("users.view", async (req) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const users = await db.user.findMany({
    where: q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, name: true, email: true, status: true, xp: true, createdAt: true, role: { select: { key: true } } },
  });
  return { users };
});
