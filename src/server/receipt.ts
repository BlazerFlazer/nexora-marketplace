import "server-only";
import { db } from "@/lib/db";
import { getAdmin, getGuestToken, getUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { STATUS_LABELS } from "./orders";

/** Loads an order only if the current visitor owns it (user or guest cookie) or is staff with orders.view. */
export async function loadOwnedOrder(id: string) {
  const order = await db.order.findUnique({
    where: { id },
    include: { items: true, history: { orderBy: { createdAt: "asc" } }, payment: true },
  });
  if (!order) return null;
  const [user, admin, guest] = await Promise.all([getUser(), getAdmin(), getGuestToken(false)]);
  if (user && order.userId === user.id) return order;
  if (!order.userId && guest && order.guestToken === guest) return order;
  if (admin && can(admin.role, "orders.view")) return order;
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const usd = (v: { toString(): string }) => `$${Number(v.toString()).toFixed(2)}`;

export function receiptHtml(order: NonNullable<Awaited<ReturnType<typeof loadOwnedOrder>>>): string {
  const rows = order.items
    .map((i) => `<tr><td>${esc(i.title)}</td><td class="r">${i.quantity}</td><td class="r">${usd(i.unitPrice)}</td><td class="r">${usd(i.lineTotal)}</td></tr>`)
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DEMO receipt ${esc(order.number)} — NOT A REAL TRANSACTION</title>
<style>
  body{font-family:ui-sans-serif,system-ui,sans-serif;background:#f4f3ef;color:#0c0d12;margin:0;padding:32px}
  .sheet{position:relative;max-width:720px;margin:0 auto;background:#fff;border-radius:16px;padding:40px;overflow:hidden;box-shadow:0 20px 60px -30px rgba(0,0,0,.3)}
  .wm{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
  .wm span{transform:rotate(-24deg);font-size:64px;font-weight:800;letter-spacing:.06em;color:rgba(139,92,246,.13);white-space:nowrap;text-align:center;line-height:1.1}
  h1{font-size:28px;margin:0 0 4px;letter-spacing:-.03em} .muted{color:#5b5e6e;font-size:13px}
  .banner{background:#0c0d12;color:#a3ff78;font-weight:700;padding:10px 14px;border-radius:10px;font-size:13px;margin:20px 0;letter-spacing:.04em}
  table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px} td,th{padding:10px 6px;border-bottom:1px solid #eee;text-align:left} .r{text-align:right}
  .tot td{border:0;padding:4px 6px} .grand td{font-size:18px;font-weight:800;padding-top:12px}
  @media print{body{background:#fff;padding:0}.sheet{box-shadow:none}}
</style></head><body><div class="sheet">
<div class="wm" aria-hidden="true"><span>DEMO<br>NOT A REAL TRANSACTION</span></div>
<h1>NEXORA — Demo receipt</h1>
<div class="muted">Order ${esc(order.number)} · ${order.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC · Status: ${esc(STATUS_LABELS[order.status])}</div>
<div class="banner">DEMONSTRATION MODE — No real payment was taken and nothing will be delivered.</div>
<div class="muted"><strong>Fictional customer:</strong> ${esc(order.customerName)} · ${esc(order.customerEmail)}<br>
${esc(order.addressLine)}, ${esc(order.city)}, ${esc(order.country)} ${esc(order.postalCode)}<br>
<strong>Delivery (simulated):</strong> ${order.deliveryMethod} · <strong>Payment (simulated):</strong> ${esc(order.payment?.label ?? "—")}</div>
<table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Unit</th><th class="r">Total</th></tr></thead><tbody>${rows}</tbody></table>
<table class="tot">
<tr><td>Subtotal</td><td class="r">${usd(order.subtotal)}</td></tr>
<tr><td>Promo${order.promoCode ? ` (${esc(order.promoCode)})` : ""}</td><td class="r">−${usd(order.discountTotal)}</td></tr>
<tr><td>Demo shipping</td><td class="r">${usd(order.shippingTotal)}</td></tr>
<tr class="grand"><td>Total (not charged)</td><td class="r">${usd(order.total)}</td></tr>
</table>
<p class="muted" style="margin-top:28px">This document has no legal or financial value. Product data comes from public sample APIs (DummyJSON, Fake Store API).</p>
</div></body></html>`;
}
