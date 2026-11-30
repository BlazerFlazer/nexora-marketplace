import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Database access for both runtimes.
 *
 * - Cloudflare Workers: connections may not be reused across requests, so a PrismaClient is created
 *   per request (keyed on the request's ExecutionContext) using the Hyperdrive connection string.
 *   Hyperdrive pools the real Neon connections globally.
 * - Node (next dev, tests, seed, scripts): one long-lived client with DATABASE_URL.
 *
 * `db` keeps the same API as a PrismaClient so existing code is unchanged.
 */

const isWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

function makeClient(connectionString: string) {
  const adapter = new PrismaPg({ connectionString, max: isWorkers ? 1 : 10 });
  return new PrismaClient({ adapter, log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const perRequest = new WeakMap<object, PrismaClient>();

type CfContext = { env: { HYPERDRIVE?: { connectionString: string } }; ctx: object & { waitUntil?: (p: Promise<unknown>) => void } };
let getCfContext: (() => CfContext) | null = null;
if (isWorkers) {
  // Resolved lazily so Node bundles/tests never require the Workers runtime.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  getCfContext = () => (require("@opennextjs/cloudflare") as { getCloudflareContext: () => CfContext }).getCloudflareContext();
}

export function getDb(): PrismaClient {
  if (getCfContext) {
    const { env, ctx } = getCfContext();
    const hit = perRequest.get(ctx);
    if (hit) return hit;
    const url = env.HYPERDRIVE?.connectionString ?? process.env.DATABASE_URL;
    if (!url) throw new Error("No database binding (HYPERDRIVE) or DATABASE_URL configured");
    const client = makeClient(url);
    perRequest.set(ctx, client);
    return client;
  }
  if (!globalForPrisma.prisma) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalForPrisma.prisma = makeClient(url);
  }
  return globalForPrisma.prisma;
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
