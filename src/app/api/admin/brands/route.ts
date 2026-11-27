import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";
import { adminRoute } from "@/server/admin";

export const POST = adminRoute("catalog.manage", async (req, { log }) => {
  const { name } = await body(req, z.object({ name: z.string().trim().min(1).max(60) }));
  const slug = slugify(name);
  if (await db.brand.findUnique({ where: { slug } })) throw new HttpError(409, "Brand already exists");
  const b = await db.brand.create({ data: { name, slug } });
  await log("brand.create", b.id, { name });
  return b;
});
