import { route } from "@/lib/api";
import { ProductQuerySchema } from "@/lib/validation";
import { facets, searchProducts } from "@/server/catalog";
import { track } from "@/server/analytics";

export const GET = route(async (req) => {
  const q = ProductQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const [result, f] = await Promise.all([searchProducts(q), req.nextUrl.searchParams.get("facets") ? facets(q) : null]);
  if (q.q && q.page === 1) await track({ type: "search", meta: { q: q.q, results: result.total } });
  return { ...result, facets: f };
});
