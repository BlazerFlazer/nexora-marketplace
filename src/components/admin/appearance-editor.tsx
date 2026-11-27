"use client";
import { Plus, Trash2 } from "lucide-react";
import type { Branding, FooterConfig } from "@/lib/config/schema";
import { aGhost, aInput, aPrimary, ALabel, Panel, Pill } from "./ui";
import { useConfigEditor } from "./use-config";
import { PreviewFrame } from "./preview-frame";
import { cn } from "@/lib/utils";

export function AppearanceEditor({ branding, footer }: { branding: { published: Branding; draft: Branding | null }; footer: { published: FooterConfig; draft: FooterConfig | null } }) {
  const b = useConfigEditor("branding", branding.published, branding.draft);
  const f = useConfigEditor("footer", footer.published, footer.draft);
  const bv = b.value, fv = f.value;
  const setB = <K extends keyof Branding>(k: K, v: Branding[K]) => b.setValue({ ...bv, [k]: v });
  const setF = <K extends keyof FooterConfig>(k: K, v: FooterConfig[K]) => f.setValue({ ...fv, [k]: v });
  const busy = b.busy || f.busy;
  const hasDraft = b.hasDraft || f.hasDraft;

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {hasDraft ? <Pill tone="warn">unpublished draft</Pill> : <Pill tone="mint">in sync with live</Pill>}
          <button disabled={busy} onClick={async () => { await b.saveDraft(); await f.saveDraft(); }} className={`${aGhost} ml-auto`}>Save draft & preview</button>
          {hasDraft && <button disabled={busy} onClick={async () => { if (b.hasDraft) await b.discard(); if (f.hasDraft) await f.discard(); }} className={aGhost}>Discard</button>}
          <button disabled={busy} onClick={async () => { await b.publish(); await f.publish(); }} className={aPrimary}>Publish</button>
        </div>
        <Panel title="Brand">
          <div className="grid gap-3 sm:grid-cols-3">
            <ALabel label="Marketplace name"><input value={bv.name} onChange={(e) => setB("name", e.target.value)} className={aInput} /></ALabel>
            <ALabel label="Logo mark text"><input value={bv.logoText} onChange={(e) => setB("logoText", e.target.value)} className={aInput} maxLength={12} /></ALabel>
            <ALabel label="Slogan"><input value={bv.slogan} onChange={(e) => setB("slogan", e.target.value)} className={aInput} /></ALabel>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(["primary", "accent", "highlight"] as const).map((k) => (
              <ALabel key={k} label={k === "primary" ? "Primary (violet)" : k === "accent" ? "Accent (mint)" : "Highlight (blue)"}>
                <div className="flex gap-2"><input type="color" value={bv[k]} onChange={(e) => setB(k, e.target.value)} className="h-10 w-12 rounded-lg border border-line bg-surface p-1" /><input value={bv[k]} onChange={(e) => setB(k, e.target.value)} className={`${aInput} font-mono`} /></div>
              </ALabel>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <ALabel label="Default theme">
              <div className="flex gap-1.5">{(["dark", "light"] as const).map((t) => <button key={t} onClick={() => setB("defaultTheme", t)} className={cn(aGhost, bv.defaultTheme === t && "border-blue text-blue")}>{t}</button>)}</div>
            </ALabel>
            <ALabel label="Button style">
              <div className="flex gap-1.5">{(["pill", "soft", "sharp"] as const).map((t) => <button key={t} onClick={() => setB("buttonStyle", t)} className={cn(aGhost, bv.buttonStyle === t && "border-blue text-blue", t === "pill" ? "rounded-full" : t === "soft" ? "rounded-xl" : "rounded-none")}>{t}</button>)}</div>
            </ALabel>
          </div>
          <p className="mt-3 text-[11.5px] text-ink-2">Default theme applies to visitors who haven&apos;t chosen one. Brand colours apply to the dark theme; the light theme uses contrast-tuned variants.</p>
        </Panel>
        <Panel title="Footer">
          <div className="grid gap-3">
            <ALabel label="About text"><textarea rows={3} value={fv.about} onChange={(e) => setF("about", e.target.value)} className={`${aInput} h-auto py-2`} /></ALabel>
            <div className="grid gap-3 sm:grid-cols-3">
              <ALabel label="Contact email"><input value={fv.email} onChange={(e) => setF("email", e.target.value)} className={aInput} /></ALabel>
              <ALabel label="Phone"><input value={fv.phone} onChange={(e) => setF("phone", e.target.value)} className={aInput} /></ALabel>
              <ALabel label="Address"><input value={fv.address} onChange={(e) => setF("address", e.target.value)} className={aInput} /></ALabel>
            </div>
            <div>
              <p className="mb-1.5 text-[12px] font-semibold text-ink-2">Social links</p>
              {fv.socials.map((s, i) => (
                <div key={i} className="mb-1.5 flex gap-2">
                  <input value={s.label} onChange={(e) => setF("socials", fv.socials.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} className={`${aInput} w-32`} aria-label="Label" />
                  <input value={s.href} onChange={(e) => setF("socials", fv.socials.map((x, k) => (k === i ? { ...x, href: e.target.value } : x)))} className={aInput} aria-label="URL" />
                  <button onClick={() => setF("socials", fv.socials.filter((_, k) => k !== i))} className="rounded-md p-2 text-danger hover:bg-danger/10" aria-label="Remove link"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {fv.socials.length < 6 && <button onClick={() => setF("socials", [...fv.socials, { label: "Link", href: "https://" }])} className={`${aGhost} h-8`}><Plus className="h-4 w-4" /> Add link</button>}
            </div>
          </div>
        </Panel>
      </div>
      <PreviewFrame nonce={b.previewNonce + f.previewNonce} hasDraft={hasDraft} />
    </div>
  );
}
