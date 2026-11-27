import type { Metadata } from "next";
import { CategoryShowcase } from "@/components/home/categories";
import { categoryStats } from "@/server/catalog";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Categories", description: "Twelve product worlds, generated from the live demo catalog." };
export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const cats = await categoryStats();
  const sources = await db.product.groupBy({ by: ["source"], _count: true, where: { status: "ACTIVE", visible: true } }).catch(() => []);
  return (
    <>
      <CategoryShowcase categories={cats} />
      <div className="mx-auto -mt-10 max-w-[1440px] px-4 sm:px-6">
        <p className="text-[13px] text-ink-2">
          Availability is computed from imported products:{" "}
          {sources.map((s) => `${s._count} from ${s.source === "DUMMYJSON" ? "DummyJSON" : s.source === "FAKESTORE" ? "Fake Store API" : s.source.toLowerCase()}`).join(", ")}.
          Categories without products show “awaiting stock”.
        </p>
      </div>
    </>
  );
}
