import type { Metadata } from "next";
import { CompareClient } from "@/components/shop/compare-client";

export const metadata: Metadata = { title: "Compare", robots: { index: false } };

export default function ComparePage() {
  return <CompareClient />;
}
