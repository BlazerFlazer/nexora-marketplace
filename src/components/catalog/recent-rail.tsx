"use client";
import { useQuery } from "@tanstack/react-query";
import type { ProductCardData } from "@/server/catalog";
import { useRecent } from "@/store/local";
import { api } from "@/hooks/use-shop";
import { DragRail } from "@/components/home/trending";
import { useApp } from "@/components/providers/app-context";

/** Recently viewed products (stored per browser; members also get a server-side history). */
export function RecentRail({ exclude }: { exclude?: string }) {
  const { t } = useApp();
  const ids = useRecent((s) => s.ids).filter((id) => id !== exclude);
  const key = ids.slice(0, 12).join(",");
  const q = useQuery({
    queryKey: ["recent", key],
    queryFn: () => api<{ items: ProductCardData[] }>(`/api/products/by-ids?ids=${key}`),
    enabled: ids.length > 0,
  });
  if (!q.data?.items.length) return null;
  return <DragRail items={q.data.items} kicker={t("product.recent")} title={t("product.recent")} />;
}

export function ProductRail({ items, kicker, title }: { items: ProductCardData[]; kicker: string; title: string }) {
  if (!items.length) return null;
  return <DragRail items={items} kicker={kicker} title={title} />;
}
