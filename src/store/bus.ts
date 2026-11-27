/**
 * Tiny typed event bus connecting shopping actions to the animation layers
 * (Living Stickmen, fly-to-cart, achievement toasts) without React re-renders.
 */
export type BusEvents = {
  "cart:add": { from: DOMRect | null; image?: string; title: string };
  "cart:pulse": undefined;
  "wishlist:add": { from: DOMRect | null };
  "checkout:success": { orderNumber: string };
  "search:focus": { rect: DOMRect };
  "search:blur": undefined;
  "compare:open": undefined;
  "discount:show": { rect: DOMRect };
  "theme:night": { rect: DOMRect | null };
  "loading:start": { rect: DOMRect; id: string };
  "loading:end": { id: string };
  "xp:award": { amount: number; unlocked: { key: string; name: string; icon: string; xp: number }[] };
};

type Handler<T> = (payload: T) => void;
const handlers = new Map<keyof BusEvents, Set<Handler<unknown>>>();

export const bus = {
  on<K extends keyof BusEvents>(event: K, fn: Handler<BusEvents[K]>): () => void {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event)!.add(fn as Handler<unknown>);
    return () => handlers.get(event)?.delete(fn as Handler<unknown>);
  },
  emit<K extends keyof BusEvents>(event: K, ...payload: BusEvents[K] extends undefined ? [] : [BusEvents[K]]) {
    handlers.get(event)?.forEach((fn) => fn(payload[0]));
  },
};
