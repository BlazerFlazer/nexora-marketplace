"use client";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { RepairScene } from "@/stickmen/scenes";
import { Button } from "@/components/ui/button";

export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center" role="alert">
      <RepairScene />
      <h1 className="mt-6 font-display text-4xl font-bold tracking-[-0.04em]">Something came loose.</h1>
      <p className="mt-3 text-ink-2">A stickman is already on it with a wrench. You can try again — your cart is safe.</p>
      {error.digest && <p className="mt-2 font-mono text-[11px] text-ink-2">Ref {error.digest}</p>}
      <Button className="mt-8" onClick={reset} icon={<RotateCcw className="h-4 w-4" />}>Try again</Button>
    </div>
  );
}
