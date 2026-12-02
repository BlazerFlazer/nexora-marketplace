import "server-only";

/**
 * Runs work after the response without blocking it.
 * On Cloudflare Workers the promise is registered with ctx.waitUntil (otherwise it would be cancelled
 * when the response is sent); in Node it simply runs detached. Errors are always contained.
 */
export function runInBackground(label: string, work: () => Promise<unknown>): void {
  const p = work().catch((e) => log("error", "background", `${label} failed`, { error: e instanceof Error ? e.message : String(e) }));
  try {
    if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getCloudflareContext } = require("@opennextjs/cloudflare") as { getCloudflareContext: () => { ctx: { waitUntil: (p: Promise<unknown>) => void } } };
      getCloudflareContext().ctx.waitUntil(p);
    }
  } catch {
    /* not in a request context — the detached promise still runs */
  }
}

/** Structured JSON log line (Cloudflare Workers Logs / Logpush parse these). Never pass secrets or PII. */
export function log(level: "info" | "warn" | "error", source: string, message: string, meta?: Record<string, unknown>) {
  const line = JSON.stringify({ level, source, message, ...meta, ts: new Date().toISOString() });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
