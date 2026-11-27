import type { Metadata } from "next";
import { ProsePage } from "@/components/shop/prose";

export const metadata: Metadata = { title: "About", description: "What NEXORA is, and what it deliberately is not." };

export default function AboutPage() {
  return (
    <ProsePage kicker="About" title="A marketplace that behaves like a place.">
      <p>
        <strong>NEXORA</strong> is a demonstration of <em>Living Commerce</em> — an interface that reacts to you. Small articulated stickmen live in the
        page, notice where your cursor is heading, carry parcels to the cart and celebrate when you finish a checkout.
      </p>
      <h2>Where the products come from</h2>
      <p>
        Every product is imported on the server from two public sample APIs — <strong>DummyJSON</strong> and <strong>Fake Store API</strong> — validated,
        normalised into one model, de-duplicated and stored in PostgreSQL. If those APIs are down, a bundled snapshot keeps the store browsable. None of it is a
        verified merchant inventory.
      </p>
      <h2>What never happens here</h2>
      <ul>
        <li>No real payment is taken. There is no field for a card number, CVV or bank credentials.</li>
        <li>No parcel is shipped. Order statuses marked “Simulated” are advanced by an administrator for demonstration.</li>
        <li>XP and achievements have no monetary value and cannot be redeemed.</li>
      </ul>
      <h2>How it is built</h2>
      <p>
        Next.js App Router, React, TypeScript (strict), Tailwind CSS, Three.js via React Three Fiber, GSAP ScrollTrigger, Motion, Lenis, Zustand,
        TanStack Query, PostgreSQL with Prisma, Zod validation and a custom canvas engine for the stickmen.
      </p>
    </ProsePage>
  );
}
