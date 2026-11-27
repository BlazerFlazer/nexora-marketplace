import type { Metadata } from "next";
import { ProsePage } from "@/components/shop/prose";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <ProsePage kicker="Privacy" title="What we store, and why.">
      <p>This is a demonstration site. Please use fictional details everywhere — the checkout can generate them for you.</p>
      <h2>Stored in the database</h2>
      <ul>
        <li>Account: name, email, a scrypt password hash (never the password), preferences, XP.</li>
        <li>Demo orders: the fictional customer details you entered, items, totals and a simulated payment label. No card data exists.</li>
        <li>Activity events (page and product views, add-to-cart, searches) used for the admin analytics dashboard.</li>
        <li>Session records: only a SHA-256 hash of your session token.</li>
      </ul>
      <h2>Stored in your browser</h2>
      <ul>
        <li>Cookies: session, guest cart token and display preferences (language, currency, theme, motion).</li>
        <li>Local storage: comparison list, guest wishlist and recently viewed products.</li>
      </ul>
      <h2>Not collected</h2>
      <p>No tracking pixels, no advertising cookies, no third-party analytics. The newsletter form validates your email and discards it.</p>
    </ProsePage>
  );
}
