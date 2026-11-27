import { body } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { BannerInput } from "@/server/admin-banners";

export const POST = adminRoute("content.manage", async (req, { log }) => {
  const input = await body(req, BannerInput);
  const b = await db.banner.create({ data: input });
  await log("banner.create", b.id, { message: b.message });
  return { id: b.id };
});
