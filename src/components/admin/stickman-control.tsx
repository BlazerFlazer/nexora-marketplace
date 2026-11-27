"use client";
import { useEffect, useRef, useState } from "react";
import { ShoppingBag, CreditCard, Heart, Sparkles, RotateCcw } from "lucide-react";
import type { StickmanSettings } from "@/lib/config/schema";
import { DEFAULT_STICKMEN } from "@/lib/config/schema";
import { StickmanEngine, type EngineSettings, type FsmState } from "@/stickmen/engine";
import { aGhost, aInput, aPrimary, ALabel, AToggle, Panel, Pill, useAdminAction } from "./ui";
import { cn } from "@/lib/utils";

const STATE_TONE: Partial<Record<FsmState, string>> = { Running: "text-blue", Carrying: "text-warn", Celebrating: "text-mint", Climbing: "text-violet", Observing: "text-blue", Interacting: "text-warn", Sleeping: "text-ink-2" };

export function StickmanControl({ initial }: { initial: StickmanSettings }) {
  const [s, setS] = useState(initial);
  const { run, busy } = useAdminAction();
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StickmanEngine | null>(null);
  const [states, setStates] = useState<{ id: number; state: FsmState }[]>([]);
  const [cartCount, setCartCount] = useState(0);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const set = <K extends keyof StickmanSettings>(k: K, v: StickmanSettings[K]) => setS((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    const e = new StickmanEngine(canvas.current, { ...s, enabled: true } as EngineSettings, { onStates: setStates, onCartDrop: () => setCartCount((c) => c + 1) }, { container: stage.current });
    engine.current = e;
    e.start();
    const ro = new ResizeObserver(() => e.resize());
    ro.observe(stage.current);
    return () => {
      ro.disconnect();
      e.destroy();
      engine.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engine.current?.update({ ...s, enabled: s.enabled } as EngineSettings);
  }, [s]);

  const counts = states.reduce<Record<string, number>>((m, x) => ((m[x.state] = (m[x.state] ?? 0) + 1), m), {});

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1.25fr]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {dirty ? <Pill tone="warn">unsaved changes</Pill> : <Pill tone="mint">live settings</Pill>}
          <button onClick={() => setS(DEFAULT_STICKMEN)} className={`${aGhost} ml-auto`}><RotateCcw className="h-4 w-4" /> Defaults</button>
          <button disabled={!dirty || busy} onClick={() => run("/api/admin/stickmen", { method: "PUT", json: s }, "Living World updated storewide")} className={aPrimary}>Save & apply</button>
        </div>
        <Panel title="Population">
          <div className="space-y-4">
            <AToggle checked={s.enabled} onChange={(v) => set("enabled", v)} label="Enable Living Stickmen storewide" />
            <Range label="Maximum active stickmen" value={s.maxActive} min={0} max={8} step={1} onChange={(v) => set("maxActive", v)} />
            <div className="grid grid-cols-2 gap-3">
              <ALabel label="Character colour"><div className="flex gap-2"><input type="color" value={s.color} onChange={(e) => set("color", e.target.value)} className="h-10 w-12 rounded-lg border border-line bg-surface p-1" /><input value={s.color} onChange={(e) => set("color", e.target.value)} className={`${aInput} font-mono`} /></div></ALabel>
              <ALabel label="Seasonal accessory">
                <select value={s.accessory} onChange={(e) => set("accessory", e.target.value as StickmanSettings["accessory"])} className={aInput}>
                  <option value="none">None</option><option value="santa">Winter hat</option><option value="scarf">Scarf</option><option value="party">Party hat</option><option value="sunglasses">Sunglasses</option>
                </select>
              </ALabel>
            </div>
            <p className="text-[11.5px] text-ink-2">#F5F5F7 follows the theme automatically (light ink in dark mode, dark ink in light mode).</p>
          </div>
        </Panel>
        <Panel title="Behaviour">
          <div className="space-y-4">
            <Range label="Character size" value={s.size} min={0.6} max={1.8} step={0.05} onChange={(v) => set("size", v)} fmt={(v) => `${v.toFixed(2)}×`} />
            <Range label="Movement speed" value={s.speed} min={0.4} max={2.5} step={0.05} onChange={(v) => set("speed", v)} fmt={(v) => `${v.toFixed(2)}×`} />
            <Range label="Cursor detection radius" value={s.detectionRadius} min={60} max={300} step={5} onChange={(v) => set("detectionRadius", v)} fmt={(v) => `${v}px`} />
            <Range label="Idle animation frequency" value={s.idleFrequency} min={0} max={1} step={0.05} onChange={(v) => set("idleFrequency", v)} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Range label="Interaction intensity" value={s.intensity} min={0.2} max={2} step={0.05} onChange={(v) => set("intensity", v)} fmt={(v) => `${v.toFixed(2)}×`} />
            <ALabel label="Mobile behaviour">
              <div className="flex gap-1.5">{(["tap", "reduced", "off"] as const).map((m) => <button key={m} onClick={() => set("mobileMode", m)} className={cn(aGhost, s.mobileMode === m && "border-blue text-blue")}>{m === "tap" ? "Tap interactions" : m === "reduced" ? "Single helper" : "Off on touch"}</button>)}</div>
            </ALabel>
          </div>
        </Panel>
        <Panel title="Interactions">
          <div className="grid gap-3 sm:grid-cols-2">
            <AToggle checked={s.cartInteractions} onChange={(v) => set("cartInteractions", v)} label="Add-to-cart couriers" />
            <AToggle checked={s.checkoutInteractions} onChange={(v) => set("checkoutInteractions", v)} label="Checkout crew" />
            <AToggle checked={s.wishlistInteractions} onChange={(v) => set("wishlistInteractions", v)} label="Wishlist hearts" />
            <AToggle checked={s.loadingInteractions} onChange={(v) => set("loadingInteractions", v)} label="Loading builders" />
          </div>
          <p className="mt-3 text-[11.5px] text-ink-2">Visitors can always switch stickmen off in their settings, and reduced-motion preferences disable them automatically.</p>
        </Panel>
      </div>

      <Panel title="Interactive preview" className="xl:sticky xl:top-20 xl:self-start">
        <div ref={stage} className="relative h-[460px] overflow-hidden rounded-xl border border-line bg-bg">
          <div className="blueprint absolute inset-0 opacity-60" aria-hidden />
          <div className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-[12px] font-bold text-bg" data-stickman-target="cart">
            <ShoppingBag className="h-4 w-4" /> {cartCount}
          </div>
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[12px] font-semibold" data-stickman-target="wishlist"><Heart className="h-4 w-4" /> Wishlist</div>
          <div className="absolute inset-x-0 top-[42%] flex flex-wrap items-center justify-center gap-6 px-6">
            <button data-stickman="cart" onClick={(e) => engine.current?.cart(e.currentTarget.getBoundingClientRect())} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-bold text-bg"><ShoppingBag className="h-4 w-4" /> Add to cart</button>
            <button data-stickman="checkout" className="inline-flex h-11 items-center gap-2 rounded-full bg-mint px-5 text-[13px] font-bold text-on-accent"><CreditCard className="h-4 w-4" /> Checkout</button>
            <button data-stickman="wishlist" onClick={(e) => engine.current?.wishlist(e.currentTarget.getBoundingClientRect())} className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-[13px] font-bold"><Heart className="h-4 w-4" /> Wishlist</button>
          </div>
          <button onClick={() => engine.current?.celebrate(stage.current?.getBoundingClientRect())} className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-bg-2 px-3 py-1.5 text-[12px] font-semibold"><Sparkles className="h-3.5 w-3.5" /> Celebrate</button>
          <canvas ref={canvas} className="pointer-events-none absolute inset-0" aria-hidden />
        </div>
        <div className="mt-3">
          <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-2">Finite state machine — live</p>
          <div className="flex flex-wrap gap-1.5">
            {(["Idle", "Observing", "Walking", "Running", "Jumping", "Climbing", "Carrying", "Interacting", "Celebrating", "Returning", "Sleeping"] as FsmState[]).map((st) => (
              <span key={st} className={cn("rounded-md border px-2 py-1 font-mono text-[11px]", counts[st] ? `border-line-strong bg-surface font-bold ${STATE_TONE[st] ?? ""}` : "border-line text-ink-2/50")}>
                {st}{counts[st] ? ` ×${counts[st]}` : ""}
              </span>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}

function Range({ label, value, min, max, step, onChange, fmt = (v) => String(v) }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex justify-between text-[12px] font-semibold text-ink-2"><span>{label}</span><span className="font-mono text-ink">{fmt(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </label>
  );
}
