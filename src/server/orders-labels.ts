import type { OrderStatus } from "@prisma/client";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED_SIMULATED: "Shipped — Simulated",
  DELIVERED_SIMULATED: "Delivered — Simulated",
  CANCELLED: "Cancelled",
  REFUNDED_SIMULATED: "Refunded — Simulated",
};

/** Allowed transitions for the admin status workflow. */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED_SIMULATED", "CANCELLED"],
  SHIPPED_SIMULATED: ["DELIVERED_SIMULATED"],
  DELIVERED_SIMULATED: ["REFUNDED_SIMULATED"],
  CANCELLED: [],
  REFUNDED_SIMULATED: [],
};
