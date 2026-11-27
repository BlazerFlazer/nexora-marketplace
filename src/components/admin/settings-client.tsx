"use client";
import { useState } from "react";
import type { Rates } from "@/lib/config/schema";
import { aGhost, aInput, aPrimary, ALabel, Panel, useAdminAction } from "./ui";

export function AdminSettingsClient({ rates, canRates, sessions }: { rates: Rates; canRates: boolean; sessions: number }) {
  const { run, busy } = useAdminAction();
  const [r, setR] = useState(rates);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel title="Change password">
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (pw.next !== pw.confirm) {
              const { toast } = await import("sonner");
              toast.error("Passwords don't match");
              return;
            }
            if (await run("/api/account/password?scope=admin", { method: "POST", json: { current: pw.current, next: pw.next } }, "Password changed — other sessions signed out")) setPw({ current: "", next: "", confirm: "" });
          }}
        >
          <ALabel label="Current password"><input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={aInput} /></ALabel>
          <ALabel label="New password" hint="10+ characters with upper, lower case and a number."><input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={aInput} /></ALabel>
          <ALabel label="Confirm"><input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={aInput} /></ALabel>
          <button disabled={busy || !pw.current || !pw.next} className={aPrimary}>Update password</button>
        </form>
        <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-[13px]">
          <span>{sessions} active admin session{sessions === 1 ? "" : "s"} · expire after 8h</span>
          <button disabled={busy || sessions < 2} onClick={() => run("/api/admin/sessions", { method: "DELETE" }, "Other sessions revoked")} className={aGhost}>Sign out other sessions</button>
        </div>
      </Panel>
      <Panel title="Demonstration exchange rates">
        <p className="mb-3 text-[12.5px] text-ink-2">Catalog prices are stored in USD. These rates only convert display prices and are labelled as demo rates — never live financial quotes.</p>
        <div className="grid grid-cols-2 gap-3">
          <ALabel label="1 USD → UZS"><input type="number" step="1" disabled={!canRates} value={r.UZS} onChange={(e) => setR({ ...r, UZS: Number(e.target.value) })} className={aInput} /></ALabel>
          <ALabel label="1 USD → EUR"><input type="number" step="0.01" disabled={!canRates} value={r.EUR} onChange={(e) => setR({ ...r, EUR: Number(e.target.value) })} className={aInput} /></ALabel>
        </div>
        <div className="mt-3"><ALabel label="Note shown with rates"><input disabled={!canRates} value={r.updatedNote} onChange={(e) => setR({ ...r, updatedNote: e.target.value })} className={aInput} /></ALabel></div>
        <button disabled={!canRates || busy} onClick={() => run("/api/admin/config/rates", { method: "PUT", json: { value: r, mode: "publish" } }, "Rates published")} className={`${aPrimary} mt-4`}>Save rates</button>
        {!canRates && <p className="mt-2 text-[11.5px] text-ink-2">Requires settings.manage.</p>}
      </Panel>
    </div>
  );
}
