"use client";
import { useEffect, useState } from "react";
import { Monitor, Smartphone, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

/** Live storefront preview rendering the saved draft (`?preview=draft`, admin-only on the server). */
export function PreviewFrame({ nonce, hasDraft }: { nonce: number; hasDraft: boolean }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [ready, setReady] = useState(false);
  const src = `/?n=${nonce}`;

  // Turn on the admin-only draft-preview cookie while the editor is open; turn it off on leave.
  useEffect(() => {
    fetch("/api/admin/preview", { method: "POST" }).finally(() => setReady(true));
    return () => {
      void fetch("/api/admin/preview", { method: "DELETE", keepalive: true });
    };
  }, []);
  return (
    <div className="rounded-2xl border border-line bg-bg-2 p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-2">Live preview {hasDraft ? "· draft" : "· published"}</span>
        <div className="ml-auto flex rounded-lg border border-line p-0.5">
          <button onClick={() => setDevice("desktop")} aria-label="Desktop preview" className={cn("rounded-md p-1", device === "desktop" && "bg-blue text-white")}><Monitor className="h-4 w-4" /></button>
          <button onClick={() => setDevice("mobile")} aria-label="Mobile preview" className={cn("rounded-md p-1", device === "mobile" && "bg-blue text-white")}><Smartphone className="h-4 w-4" /></button>
        </div>
        <a href={src} target="_blank" className="rounded-md p-1 hover:bg-surface" aria-label="Open preview in new tab"><ExternalLink className="h-4 w-4" /></a>
      </div>
      <div className="flex justify-center overflow-hidden rounded-xl border border-line bg-bg">
        <div className={cn("origin-top", device === "desktop" ? "h-[560px] w-full" : "h-[640px] w-[375px]")}>
          {!ready ? (
            <div className="skeleton h-full w-full" />
          ) : device === "desktop" ? (
            <div className="relative h-full w-full overflow-hidden">
              <iframe key={`d${nonce}`} src={src} title="Storefront preview" className="absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50 border-0" />
            </div>
          ) : (
            <iframe key={`m${nonce}`} src={src} title="Storefront mobile preview" className="h-full w-full border-0" />
          )}
        </div>
      </div>
    </div>
  );
}
