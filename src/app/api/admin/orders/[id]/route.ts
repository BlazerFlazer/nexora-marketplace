import { z } from "zod";
import { body, HttpError } from "@/lib/api";
import { db } from "@/lib/db";
import { adminRoute } from "@/server/admin";
import { changeOrderStatus, STATUS_FLOW, STATUS_LABELS } from "@/server/orders";

type Ctx = RouteContext<"/api/admin/orders/[id]">;

export const GET = adminRoute<Ctx>("orders.view", async (_req, _a, ctx) => {
  const { id } = await ctx.params;
  const o = await db.order.findUnique({
    where: { id },
    include: { items: true, history: { orderBy: { createdAt: "asc" } }, payment: true, user: { select: { id: true, name: true, email: true } } },
  });
  if (!o) throw new HttpError(404, "Order not found");
  return { ...o, statusLabel: STATUS_LABELS[o.status], next: STATUS_FLOW[o.status].map((s) => ({ value: s, label: STATUS_LABELS[s] })) };
});

const Patch = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED_SIMULATED", "DELIVERED_SIMULATED", "CANCELLED", "REFUNDED_SIMULATED"]),
  note: z.string().trim().max(200).optional(),
});

export const PATCH = adminRoute<Ctx>("orders.manage", async (req, { admin, log }, ctx) => {
  const { id } = await ctx.params;
  const { status, note } = await body(req, Patch);
  await changeOrderStatus(id, status, admin.name, note);
  await log("order.status", id, { status, note });
  return { ok: true };
});
