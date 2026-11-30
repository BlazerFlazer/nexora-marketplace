import { Suspense } from "react";
import { TgCatalog } from "@/components/tg/catalog";
import { StickLoader } from "@/stickmen/scenes";

export default function MiniAppCatalog() {
  return (
    <Suspense fallback={<StickLoader className="py-24" />}>
      <TgCatalog />
    </Suspense>
  );
}
