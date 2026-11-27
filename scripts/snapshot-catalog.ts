// Refreshes data/fallback-catalog.json from the live providers.
// The snapshot is what the seed and the storefront fall back to when the APIs are unreachable.
import { mkdir, writeFile } from "node:fs/promises";
import { fetchProvider, normalize, PROVIDER_IDS, type NormalizedProduct } from "../src/lib/catalog/providers";

async function main() {
  const all: NormalizedProduct[] = [];
  for (const id of PROVIDER_IDS) {
    const { payload } = await fetchProvider(id, { timeoutMs: 15000 });
    const { products, rejected } = normalize(id, payload);
    console.log(`${id}: ${products.length} products (${rejected} rejected)`);
    all.push(...products);
  }
  await mkdir("data", { recursive: true });
  await writeFile("data/fallback-catalog.json", JSON.stringify(all));
  const byCat = all.reduce<Record<string, number>>((m, p) => ((m[p.categorySlug] = (m[p.categorySlug] ?? 0) + 1), m), {});
  console.log("Wrote data/fallback-catalog.json", byCat);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
