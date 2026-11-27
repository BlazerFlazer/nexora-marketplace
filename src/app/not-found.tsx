import Link from "next/link";
import { NotFoundScene } from "@/stickmen/scenes";

/** Global 404 for URLs outside any route group (rendered without the storefront shell). */
export default function GlobalNotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center px-4 text-center">
      <NotFoundScene />
      <h1 className="mt-6 font-display text-[clamp(2.4rem,6vw,4rem)] font-bold leading-none tracking-[-0.045em]">This page wandered off.</h1>
      <p className="mt-4 text-ink-2">Our search party is on it. Meanwhile, the marketplace is right where you left it.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-bg">Home</Link>
        <Link href="/marketplace" className="rounded-full border border-line px-6 py-3 text-sm font-semibold">Marketplace</Link>
      </div>
    </main>
  );
}
