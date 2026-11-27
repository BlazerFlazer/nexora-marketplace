"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
  }
});

export const MAX_COMPARE = 4;

interface CompareState {
  ids: string[];
  toggle: (id: string) => "added" | "removed" | "full";
  remove: (id: string) => void;
  clear: () => void;
}
export const useCompare = create<CompareState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const ids = get().ids;
        if (ids.includes(id)) {
          set({ ids: ids.filter((x) => x !== id) });
          return "removed";
        }
        if (ids.length >= MAX_COMPARE) return "full";
        set({ ids: [...ids, id] });
        return "added";
      },
      remove: (id) => set({ ids: get().ids.filter((x) => x !== id) }),
      clear: () => set({ ids: [] }),
    }),
    { name: "nx-compare", storage: safeStorage },
  ),
);

/** Guest wishlist (signed-in users use the server wishlist; this merges on login). */
interface GuestWishlist {
  ids: string[];
  toggle: (id: string) => boolean;
  clear: () => void;
}
export const useGuestWishlist = create<GuestWishlist>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const has = get().ids.includes(id);
        set({ ids: has ? get().ids.filter((x) => x !== id) : [id, ...get().ids].slice(0, 100) });
        return !has;
      },
      clear: () => set({ ids: [] }),
    }),
    { name: "nx-wishlist", storage: safeStorage },
  ),
);

interface RecentState {
  ids: string[];
  push: (id: string) => void;
}
export const useRecent = create<RecentState>()(
  persist(
    (set, get) => ({
      ids: [],
      push: (id) => set({ ids: [id, ...get().ids.filter((x) => x !== id)].slice(0, 12) }),
    }),
    { name: "nx-recent", storage: safeStorage },
  ),
);

interface UiState {
  cartOpen: boolean;
  searchOpen: boolean;
  quickView: string | null;
  setCartOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
  setQuickView: (slug: string | null) => void;
}
export const useUi = create<UiState>()((set) => ({
  cartOpen: false,
  searchOpen: false,
  quickView: null,
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setQuickView: (quickView) => set({ quickView }),
}));
