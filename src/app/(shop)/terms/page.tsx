import type { Metadata } from "next";
import { ProsePage } from "@/components/shop/prose";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <ProsePage kicker="Terms" title="Terms of a store that sells nothing.">
      <p><strong>Demonstration mode is permanent.</strong> No contract of sale is formed by placing an order. Orders, receipts and statuses are simulations.</p>
      <h2>Product information</h2>
      <p>Names, images, prices, ratings and reviews come from public sample APIs and may be inaccurate. They are not offers to sell, and the brands shown are not affiliated with NEXORA.</p>
      <h2>Prices and currencies</h2>
      <p>Prices are stored in USD. UZS and EUR amounts are converted at configurable demonstration rates and are not live financial quotes.</p>
      <h2>Gamification</h2>
      <p>NEXORA XP, levels and achievements are optional, have no monetary value, and cannot be exchanged, transferred or redeemed.</p>
      <h2>Acceptable use</h2>
      <p>Don’t attempt to enter real payment data, attack the service, or use it to collect other people’s information.</p>
    </ProsePage>
  );
}
