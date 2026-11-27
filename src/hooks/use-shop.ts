"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { CartView } from "@/server/cart";
import { bus } from "@/store/bus";
import { useGuestWishlist } from "@/store/local";
import { useApp } from "@/components/providers/app-context";
import type { XpAward } from "@/server/xp";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.json !== undefined ? { "content-type": "application/json" } : {}), ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Request failed", (data as { code?: string }).code);
  return data as T;
}

export const cartKey = ["cart"] as const;

export function useCart(delivery: "STANDARD" | "EXPRESS" | "PICKUP" = "STANDARD") {
  return useQuery({
    queryKey: [...cartKey, delivery],
    queryFn: () => api<CartView>(`/api/cart?delivery=${delivery}`),
    staleTime: 10_000,
  });
}

export function useCartMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { productId: string; quantity: number; mode?: "add" | "set" }) =>
      api<CartView>("/api/cart/items", { method: "POST", json: { mode: "add", ...v } }),
    onSuccess: (data) => {
      qc.setQueryData([...cartKey, "STANDARD"], data);
      qc.invalidateQueries({ queryKey: cartKey });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Add-to-cart with the full motion choreography (fly-to-cart + stickman courier). */
export function useAddToCart() {
  const m = useCartMutation();
  const { t } = useApp();
  return {
    ...m,
    add: async (p: { id: string; title: string; thumbnail: string }, quantity = 1, sourceEl?: HTMLElement | null) => {
      const rect = sourceEl?.getBoundingClientRect() ?? null;
      await m.mutateAsync({ productId: p.id, quantity, mode: "add" });
      bus.emit("cart:add", { from: rect, image: p.thumbnail, title: p.title });
      toast.success(`${t("product.added")}: ${p.title}`);
    },
  };
}

export function usePromo() {
  const qc = useQueryClient();
  const apply = useMutation({
    mutationFn: (code: string) => api<CartView>("/api/cart/promo", { method: "POST", json: { code } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKey }),
  });
  const remove = useMutation({
    mutationFn: () => api<CartView>("/api/cart/promo", { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cartKey }),
  });
  return { apply, remove };
}

export function announceXp(award: XpAward | null | undefined) {
  if (!award) return;
  bus.emit("xp:award", award);
}

/** Unified wishlist: server-backed for members, localStorage for guests. */
export function useWishlist() {
  const { user } = useApp();
  const qc = useQueryClient();
  const guest = useGuestWishlist();
  const server = useQuery({
    queryKey: ["wishlist"],
    queryFn: () => api<{ ids: string[] }>("/api/wishlist"),
    enabled: !!user,
    staleTime: 30_000,
  });
  const ids = user ? (server.data?.ids ?? []) : guest.ids;
  const toggle = useMutation({
    mutationFn: async ({ productId }: { productId: string; el?: HTMLElement | null }) => {
      if (!user) return { saved: guest.toggle(productId), xp: null };
      return api<{ saved: boolean; xp: XpAward | null }>("/api/wishlist", { method: "POST", json: { productId } });
    },
    onSuccess: (r, v) => {
      if (user) qc.invalidateQueries({ queryKey: ["wishlist"] });
      if (r.saved) {
        bus.emit("wishlist:add", { from: v.el?.getBoundingClientRect() ?? null });
        toast.success("Saved to wishlist");
      } else toast("Removed from wishlist");
      announceXp(r.xp);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return { ids, has: (id: string) => ids.includes(id), toggle };
}

export function reportXp(kind: "category_explore" | "collection_discover" | "compare" | "stickman_discover", ref: string) {
  void api<{ award: XpAward | null }>("/api/xp", { method: "POST", json: { kind, ref } })
    .then((r) => announceXp(r.award))
    .catch(() => {});
}
