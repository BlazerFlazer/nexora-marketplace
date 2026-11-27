"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2, Lock, RotateCcw, ExternalLink, ArrowUp, ArrowDown } from "lucide-react";
import { aGhost, aInput, aPrimary, ALabel, AToggle, Panel, Pill, useAdminAction } from "./ui";

export interface ProductFormValue {
  title: string; description: string; price: number; discountPercent: number; stock: number; sku: string;
  thumbnail: string; images: string[]; categoryId: string; brand: string; featured: boolean; visible: boolean;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED"; specs: { label: string; value: string }[]; modelUrl: string; modelAuthentic: boolean;
}

export function ProductForm({ id, initial, categories, brands, source, overrides, slug }: {
  id?: string; initial: ProductFormValue; categories: { id: string; name: string }[]; brands: string[]; source?: string; overrides?: string[]; slug?: string;
}) {
  const router = useRouter();
  const { run, busy } = useAdminAction();
  const [v, setV] = useState(initial);
  const [newImg, setNewImg] = useState("");
  const set = <K extends keyof ProductFormValue>(k: K, val: ProductFormValue[K]) => setV((s) => ({ ...s, [k]: val }));
  const imported = source && source !== "MANUAL";
  const final = Math.round(v.price * (100 - v.discountPercent)) / 100;

  const save = async () => {
    const payload = { ...v, sku: v.sku || null, brand: v.brand || null, modelUrl: v.modelUrl || null };
    if (id) {
      const r = await run<{ overrides: string[] }>(`/api/admin/products/${id}`, { method: "PUT", json: payload }, "Product saved");
      if (r && imported && r.overrides.length) router.refresh();
    } else {
      const r = await run<{ id: string }>("/api/admin/products", { method: "POST", json: payload }, "Product created");
      if (r) router.push(`/admin/products/${r.id}`);
    }
  };
  const move = (i: number, d: -1 | 1) => {
    const imgs = [...v.images];
    const j = i + d;
    if (j < 0 || j >= imgs.length) return;
    [imgs[i], imgs[j]] = [imgs[j]!, imgs[i]!];
    set("images", imgs);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
      <div className="space-y-4">
        {imported && (
          <div className="rounded-2xl border border-blue/30 bg-blue/10 p-4 text-[13px]">
            <p className="font-semibold">Imported from {source?.toLowerCase()}.</p>
            <p className="mt-1 text-ink-2">Fields you change become overrides and are skipped by future syncs. Rating and review count always come from the provider.</p>
            {overrides && overrides.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-warn" />
                {overrides.map((o) => <Pill key={o} tone="warn">{o}</Pill>)}
                <button onClick={() => run(`/api/admin/products/${id}`, { method: "PATCH", json: { resetOverrides: true } }, "Overrides cleared — next sync restores provider data")} className={`${aGhost} ml-2 h-7`}><RotateCcw className="h-3.5 w-3.5" /> Reset to provider</button>
              </div>
            )}
          </div>
        )}
        <Panel title="Details">
          <div className="grid gap-4">
            <ALabel label="Title"><input value={v.title} onChange={(e) => set("title", e.target.value)} className={aInput} /></ALabel>
            <ALabel label="Description"><textarea rows={5} value={v.description} onChange={(e) => set("description", e.target.value)} className={`${aInput} h-auto py-2`} /></ALabel>
            <div className="grid gap-4 sm:grid-cols-2">
              <ALabel label="Category">
                <select value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={aInput}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </ALabel>
              <ALabel label="Brand" hint="Pick an existing brand or type a new one.">
                <input list="brand-list" value={v.brand} onChange={(e) => set("brand", e.target.value)} className={aInput} />
                <datalist id="brand-list">{brands.map((b) => <option key={b} value={b} />)}</datalist>
              </ALabel>
            </div>
          </div>
        </Panel>
        <Panel title="Images">
          <ALabel label="Thumbnail URL" hint="https URLs on cdn.dummyjson.com, fakestoreapi.com or images.unsplash.com"><input value={v.thumbnail} onChange={(e) => set("thumbnail", e.target.value)} className={aInput} /></ALabel>
          <ul className="mt-4 space-y-2">
            {v.images.map((src, i) => (
              <li key={i} className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-10 w-10 rounded-md bg-surface object-contain" />
                <input value={src} onChange={(e) => set("images", v.images.map((x, k) => (k === i ? e.target.value : x)))} className={`${aInput} flex-1`} aria-label={`Image ${i + 1}`} />
                <button onClick={() => move(i, -1)} className="rounded-md p-1.5 hover:bg-surface" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                <button onClick={() => move(i, 1)} className="rounded-md p-1.5 hover:bg-surface" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                <button onClick={() => set("thumbnail", src)} className={`${aGhost} h-8`}>Use as thumb</button>
                <button onClick={() => set("images", v.images.filter((_, k) => k !== i))} className="rounded-md p-1.5 text-danger hover:bg-danger/10" aria-label="Remove image"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <input value={newImg} onChange={(e) => setNewImg(e.target.value)} placeholder="https://…" className={aInput} aria-label="New image URL" />
            <button disabled={!newImg || v.images.length >= 8} onClick={() => { set("images", [...v.images, newImg.trim()]); setNewImg(""); }} className={aGhost}><Plus className="h-4 w-4" /> Add</button>
          </div>
        </Panel>
        <Panel title="Specifications" actions={<button onClick={() => set("specs", [...v.specs, { label: "", value: "" }])} className={`${aGhost} h-8`}><Plus className="h-4 w-4" /> Row</button>}>
          <div className="space-y-2">
            {v.specs.map((s, i) => (
              <div key={i} className="flex gap-2">
                <input value={s.label} placeholder="Label" onChange={(e) => set("specs", v.specs.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} className={`${aInput} w-1/3`} aria-label="Spec label" />
                <input value={s.value} placeholder="Value" onChange={(e) => set("specs", v.specs.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))} className={aInput} aria-label="Spec value" />
                <button onClick={() => set("specs", v.specs.filter((_, k) => k !== i))} className="rounded-md p-2 text-danger hover:bg-danger/10" aria-label="Remove spec"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            {v.specs.length === 0 && <p className="text-[12.5px] text-ink-2">No specifications.</p>}
          </div>
        </Panel>
      </div>

      <div className="space-y-4">
        <Panel title="Pricing & inventory">
          <div className="grid grid-cols-2 gap-3">
            <ALabel label="Price (USD)"><input type="number" step="0.01" min={0} value={v.price} onChange={(e) => set("price", Number(e.target.value))} className={aInput} /></ALabel>
            <ALabel label="Discount %"><input type="number" min={0} max={90} value={v.discountPercent} onChange={(e) => set("discountPercent", Number(e.target.value))} className={aInput} /></ALabel>
            <ALabel label="Stock (demo)"><input type="number" min={0} value={v.stock} onChange={(e) => set("stock", Number(e.target.value))} className={aInput} /></ALabel>
            <ALabel label="SKU"><input value={v.sku} onChange={(e) => set("sku", e.target.value)} className={aInput} /></ALabel>
          </div>
          <p className="mt-3 text-[12.5px] text-ink-2">Customers see <strong className="text-ink">${final.toFixed(2)}</strong>{v.discountPercent > 0 && ` (was $${v.price.toFixed(2)})`}.</p>
        </Panel>
        <Panel title="Visibility">
          <div className="space-y-3">
            <ALabel label="Status">
              <select value={v.status} onChange={(e) => set("status", e.target.value as ProductFormValue["status"])} className={aInput}>
                <option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option>
              </select>
            </ALabel>
            <AToggle checked={v.visible} onChange={(x) => set("visible", x)} label="Visible in storefront" />
            <AToggle checked={v.featured} onChange={(x) => set("featured", x)} label="Featured" />
          </div>
        </Panel>
        <Panel title="3D model (optional)">
          <ALabel label="GLB / GLTF URL" hint="Only attach a model that genuinely represents this product."><input value={v.modelUrl} onChange={(e) => set("modelUrl", e.target.value)} placeholder="https://…/model.glb" className={aInput} /></ALabel>
          <div className="mt-3"><AToggle checked={v.modelAuthentic} onChange={(x) => set("modelAuthentic", x)} label="Manufacturer-accurate model" /></div>
          <p className="mt-2 text-[11.5px] text-ink-2">Without a model the storefront shows a clearly labelled conceptual presentation of the photo.</p>
        </Panel>
        <div className="flex gap-2">
          <button onClick={save} disabled={busy} className={`${aPrimary} h-11 flex-1`}>{busy ? "Saving…" : id ? "Save changes" : "Create product"}</button>
          {slug && <a href={`/product/${slug}`} target="_blank" className={`${aGhost} h-11`}><ExternalLink className="h-4 w-4" /> Preview</a>}
        </div>
      </div>
    </div>
  );
}
