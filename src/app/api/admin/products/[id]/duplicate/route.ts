import { adminRoute } from "@/server/admin";
import { duplicateProduct } from "@/server/admin-products";

export const POST = adminRoute<RouteContext<"/api/admin/products/[id]/duplicate">>("catalog.manage", async (_req, { log }, ctx) => {
  const { id } = await ctx.params;
  const copy = await duplicateProduct(id);
  await log("product.duplicate", copy.id, { from: id });
  return { id: copy.id };
});
