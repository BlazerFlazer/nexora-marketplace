// OpenNext for Cloudflare. Every page is dynamic (force-dynamic) and data lives in Postgres,
// so no incremental cache (R2) is configured; static assets are served from Workers Static Assets.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
