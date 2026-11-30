import "server-only";
import { db } from "@/lib/db";

export type EventType =
  | "page_view"
  | "product_view"
  | "add_to_cart"
  | "checkout_start"
  | "order_placed"
  | "register"
  | "search"
  | "wishlist_add"
  | "compare"
  | "tg_launch";

export async function track(e: { type: EventType; userId?: string | null; productId?: string; category?: string; sessionId?: string; meta?: object }) {
  try {
    await db.analyticsEvent.create({
      data: { type: e.type, userId: e.userId ?? null, productId: e.productId, category: e.category, sessionId: e.sessionId, meta: e.meta as never },
    });
  } catch (err) {
    console.warn("[analytics] dropped event", e.type, err instanceof Error ? err.message : err);
  }
}
