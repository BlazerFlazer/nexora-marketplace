import { body } from "@/lib/api";
import { adminRoute } from "@/server/admin";
import { createProduct, ProductInput } from "@/server/admin-products";

export const POST = adminRoute("catalog.manage", async (req, { log }) => {
  const input = await body(req, ProductInput);
  const p = await createProduct(input);
  await log("product.create", p.id, { title: p.title });
  return { id: p.id, slug: p.slug };
});
