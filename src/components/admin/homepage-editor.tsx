"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, X, Plus } from "lucide-react";
import type { HomepageConfig } from "@/lib/config/schema";
import { api } from "@/hooks/use-shop";
import { aGhost, aInput, aPrimary, ALabel, Panel, Pill } from "./ui";
import { useConfigEditor } from "./use-config";
import { PreviewFrame } from "./preview-frame";

const SECTION_NAMES: Record<string, string> = { hero: "Cinematic hero", categories: "Category showcase", trending: "Trending rail", featured: "Featured collection", experience: "Interactive experience", deals: "Deals" };

export function HomepageEditor({ published, draft, categories, featured }: { published: HomepageConfig; draft: HomepageConfig | null; categories: { slug: string; name: string }[]; featured: { slug: string; title: string; thumbnail: string }[] }) {
  const ed = useConfigEditor("homepage", published, draft);
  const v = ed.value;
  const set = <K extends keyof HomepageConfig>(k: K, val: HomepageConfig[K]) => ed.setValue({ ...v, [k]: val });
  const [known, setKnown] = useState(featured);
  const [term, setTerm] = useState("");
  const s = useQuery({ queryKey: ["admin-suggest", term], queryFn: () => api<{ products: { slug: string; title: string; thumbnail: string }[] }>(`/api/search/suggest?q=${encodeURIComponent(term)}`), enabled: term.length >= 2 });

  const move = (i: number, d: -1 | 1) => {
    const arr = [...v.sections];
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    set("sections", arr);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {ed.hasDraft ? <Pill tone="warn">unpublished draft</Pill> : <Pill tone="mint">in sync with live</Pill>}
          <button disabled={ed.busy} onClick={ed.saveDraft} className={`${aGhost} ml-auto`}>Save draft & preview</button>
          {ed.hasDraft && <button disabled={ed.busy} onClick={ed.discard} className={aGhost}>Discard draft</button>}
          <button disabled={ed.busy || (!ed.dirtyVsPublished && !ed.hasDraft)} onClick={ed.publish} className={aPrimary}>Publish</button>
        </div>
        <Panel title="Hero">
          <div className="grid gap-3">
            <ALabel label="Headline"><input value={v.heroHeadline} onChange={(e) => set("heroHeadline", e.target.value)} className={aInput} maxLength={80} /></ALabel>
            <ALabel label="Description"><input value={v.heroDescription} onChange={(e) => set("heroDescription", e.target.value)} className={aInput} maxLength={200} /></ALabel>
            <div className="grid grid-cols-2 gap-3">
              <ALabel label="Primary button"><input value={v.heroPrimaryCta} onChange={(e) => set("heroPrimaryCta", e.target.value)} className={aInput} /></ALabel>
              <ALabel label="Secondary button"><input value={v.heroSecondaryCta} onChange={(e) => set("heroSecondaryCta", e.target.value)} className={aInput} /></ALabel>
            </div>
          </div>
        </Panel>
        <Panel title="Section order & visibility">
          <ul className="space-y-1.5">
            {v.sections.map((sec, i) => (
              <li key={sec.key} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[13px]">
                <span className="w-5 font-mono text-[11px] text-ink-2">{i + 1}</span>
                <span className={sec.visible ? "font-semibold" : "text-ink-2 line-through"}>{SECTION_NAMES[sec.key]}</span>
                <span className="ml-auto flex gap-1">
                  <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded-md p-1 hover:bg-bg-2 disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                  <button onClick={() => move(i, 1)} disabled={i === v.sections.length - 1} className="rounded-md p-1 hover:bg-bg-2 disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                  <button onClick={() => set("sections", v.sections.map((x, k) => (k === i ? { ...x, visible: !x.visible } : x)))} className="rounded-md p-1 hover:bg-bg-2" aria-label={sec.visible ? "Hide section" : "Show section"}>{sec.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Featured collection">
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <ALabel label="Title"><input value={v.featuredTitle} onChange={(e) => set("featuredTitle", e.target.value)} className={aInput} /></ALabel>
              <ALabel label="Fallback category">
                <select value={v.featuredCategory} onChange={(e) => set("featuredCategory", e.target.value)} className={aInput}>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
              </ALabel>
            </div>
            <ALabel label="Editorial copy"><textarea rows={3} value={v.featuredCopy} onChange={(e) => set("featuredCopy", e.target.value)} className={`${aInput} h-auto py-2`} /></ALabel>
            <div>
              <p className="mb-1.5 text-[12px] font-semibold text-ink-2">Featured products (empty = top-rated in fallback category)</p>
              <ul className="mb-2 flex flex-wrap gap-1.5">
                {v.featuredProductSlugs.map((slug) => {
                  const p = known.find((k) => k.slug === slug);
                  return (
                    <li key={slug} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface py-1 pl-1 pr-2 text-[12px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p && <img src={p.thumbnail} alt="" className="h-6 w-6 rounded object-contain" />}
                      <span className="max-w-[180px] truncate">{p?.title ?? slug}</span>
                      <button onClick={() => set("featuredProductSlugs", v.featuredProductSlugs.filter((x) => x !== slug))} aria-label="Remove"><X className="h-3.5 w-3.5" /></button>
                    </li>
                  );
                })}
              </ul>
              <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search products to feature…" className={aInput} aria-label="Search products to feature" />
              {s.data && term.length >= 2 && (
                <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface">
                  {s.data.products.map((p) => (
                    <li key={p.slug}>
                      <button
                        disabled={v.featuredProductSlugs.includes(p.slug) || v.featuredProductSlugs.length >= 12}
                        onClick={() => { set("featuredProductSlugs", [...v.featuredProductSlugs, p.slug]); setKnown((k) => [...k, p]); setTerm(""); }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12.5px] hover:bg-bg-2 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" /> {p.title}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Panel>
      </div>
      <PreviewFrame nonce={ed.previewNonce} hasDraft={ed.hasDraft} />
    </div>
  );
}
