import { cookies } from "next/headers";
import { adminRoute } from "@/server/admin";
import { PREVIEW_COOKIE } from "@/lib/config/site";

/** Switches draft preview on for this browser (30 min). Drafts are still only served to staff with content.manage. */
export const POST = adminRoute("content.manage", async () => {
  (await cookies()).set(PREVIEW_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 60 });
  return { preview: true };
});

export const DELETE = adminRoute("content.manage", async () => {
  (await cookies()).delete(PREVIEW_COOKIE);
  return { preview: false };
});
