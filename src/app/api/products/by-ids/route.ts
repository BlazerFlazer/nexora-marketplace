import { route } from "@/lib/api";
import { productsByIds } from "@/server/catalog";

export const GET = route(async (req) => {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "")
    .split(",")
    .filter((s) => /^[a-z0-9]{10,40}$/i.test(s))
    .slice(0, 50);
  return { items: await productsByIds(ids) };
});
