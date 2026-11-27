"use client";
import { ArrowRight } from "lucide-react";
import { NotFoundScene } from "@/stickmen/scenes";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-context";

export default function NotFound() {
  const { t } = useApp();
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center">
      <NotFoundScene />
      <h1 className="mt-6 font-display text-[clamp(2.4rem,6vw,4rem)] font-bold leading-none tracking-[-0.045em]">{t("notfound.title")}</h1>
      <p className="mt-4 text-ink-2">{t("notfound.body")}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button href="/" icon={<ArrowRight className="h-4 w-4" />}>{t("nav.home")}</Button>
        <Button href="/marketplace" variant="outline">{t("nav.marketplace")}</Button>
      </div>
    </div>
  );
}
