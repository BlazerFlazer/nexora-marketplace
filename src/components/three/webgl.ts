let cached: boolean | null = null;

/** Probes WebGL once per page load and releases the probe context (browsers cap live contexts). */
export function hasWebGL(): boolean {
  if (typeof window === "undefined") return false;
  if (cached !== null) return cached;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    cached = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}

/** Very rough device tier so weak machines skip the heavy hero scene. */
export function lowPowerDevice(): boolean {
  if (typeof navigator === "undefined") return true;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency ?? 4;
  return (mem !== undefined && mem < 3) || cores < 3;
}

/** For useSyncExternalStore: capability never changes during a page's life, so there's nothing to subscribe to. */
export const noopSubscribe = () => () => {};
