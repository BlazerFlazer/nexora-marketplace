"use client";
import { useState } from "react";
import { Send, Check } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";

/** Web account → Telegram linking via a one-time bot deep link (the bot verifies the sender). */
export function TelegramLinkCard({ linkedUsername, linked }: { linked: boolean; linkedUsername: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="space-y-3 rounded-[28px] border border-line p-6">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Send className="h-5 w-5 text-blue" /> Telegram</h2>
      {linked ? (
        <p className="flex items-center gap-2 text-[14px]"><Check className="h-4 w-4 text-mint" /> Linked{linkedUsername ? ` to @${linkedUsername}` : ""}. Your cart, wishlist and orders are shared with the NEXORA Mini App.</p>
      ) : (
        <>
          <p className="text-[14px] text-ink-2">Link your Telegram account to shop in the NEXORA Mini App with this same cart, wishlist and order history, and get demo order updates from the bot.</p>
          {url ? (
            <div className="space-y-2">
              <a href={url} target="_blank" rel="noopener" className="inline-flex h-11 items-center gap-2 rounded-full bg-blue px-5 text-sm font-semibold text-white">Open in Telegram</a>
              <p className="text-[12px] text-ink-2">Press <b>Start</b> in the bot. The link works once and expires in 15 minutes.</p>
            </div>
          ) : (
            <Button
              size="sm"
              variant="quiet"
              state={busy ? "loading" : "idle"}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api<{ url: string }>("/api/telegram/link-code", { method: "POST" });
                  setUrl(r.url);
                } catch (e) {
                  toast.error(e instanceof ApiError ? e.message : "Could not create a link");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Connect Telegram
            </Button>
          )}
        </>
      )}
    </section>
  );
}
