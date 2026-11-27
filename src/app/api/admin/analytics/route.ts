import { adminRoute } from "@/server/admin";
import { dashboardMetrics, resolveRange, type RangeKey } from "@/server/analytics-admin";

const RANGES: RangeKey[] = ["today", "7d", "30d", "90d", "custom"];

export const GET = adminRoute("analytics.view", async (req) => {
  const sp = req.nextUrl.searchParams;
  const r = (RANGES.includes(sp.get("range") as RangeKey) ? sp.get("range") : "30d") as RangeKey;
  const { start, end } = resolveRange(r, sp.get("from"), sp.get("to"));
  return dashboardMetrics(start, end, sp.get("seeded") !== "0");
});
