import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { cardSelect, publicWhere, toCard } from "@/server/catalog";
import { getUser } from "@/lib/auth/session";
import { track } from "@/server/analytics";

export const GET = route(async (req) => {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter((s) => /^[a-z0-9]{10,40}$/i.test(s)).slice(0, 4);
  if (!ids.length) return { items: [] };
  const rows = await db.product.findMany({
    where: { id: { in: ids }, ...publicWhere },
    select: { ...cardSelect, description: true, specs: { orderBy: { sortOrder: "asc" }, select: { label: true, value: true } } },
  });
  if (rows.length >= 2) await track({ type: "compare", userId: (await getUser())?.id, meta: { ids } });
  return {
    items: ids
      .map((id) => rows.find((r) => r.id === id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => ({ ...toCard(r), description: r.description, specs: r.specs })),
  };
});
