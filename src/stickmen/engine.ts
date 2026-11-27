import { drawFigure, poseAngles, type Accessory, type Pose, type Prop } from "./skeleton";

/**
 * NEXORA Living Stickmen — behaviour engine.
 *
 * - One canvas, one requestAnimationFrame loop, zero React renders per frame.
 * - Each figure runs a finite state machine whose high-level state is derived from the
 *   step it is executing (Idle, Observing, Walking, Running, Jumping, Climbing, Carrying,
 *   Interacting, Celebrating, Returning, Sleeping).
 * - Sensors read the cursor (position + velocity) and `[data-stickman]` element rects
 *   ~10×/s, never on every frame, and never intercept input (canvas is pointer-events:none).
 */

export type FsmState =
  | "Idle" | "Observing" | "Walking" | "Running" | "Jumping" | "Climbing"
  | "Carrying" | "Interacting" | "Celebrating" | "Returning" | "Sleeping";

export interface EngineSettings {
  enabled: boolean;
  maxActive: number;
  color: string;
  size: number;
  speed: number;
  detectionRadius: number;
  idleFrequency: number;
  intensity: number;
  mobileMode: "tap" | "reduced" | "off";
  cartInteractions: boolean;
  checkoutInteractions: boolean;
  wishlistInteractions: boolean;
  loadingInteractions: boolean;
  accessory: Accessory;
}

export interface EngineHooks {
  onDiscover?: (ref: "poke" | "night-lamp" | "footer-nap" | "search-detective") => void;
  onCartDrop?: () => void;
  onStates?: (states: { id: number; state: FsmState }[]) => void;
}

interface Pt { x: number; y: number }
type Getter = () => Pt | null;

type Step =
  | { kind: "goto"; to: Getter; gait: "walk" | "run" | "carry"; state?: FsmState; arrive?: number }
  | { kind: "climb"; to: Getter }
  | { kind: "wait"; ms: number; pose: Pose; face?: Getter; pointAt?: Getter; state?: FsmState }
  | { kind: "until"; test: () => boolean; pose: Pose; timeout: number; face?: Getter; pointAt?: Getter; state?: FsmState }
  | { kind: "do"; fn: (s: Stick) => void };

interface Stick {
  id: number;
  x: number;
  y: number;
  dir: 1 | -1;
  pose: Pose;
  phase: number;
  prop: Prop;
  state: FsmState;
  steps: Step[];
  stepT: number;
  resident: boolean;
  homeX: number;
  busyWith: Element | null;
  purpose: string | null;
  hop: { sx: number; sy: number; tx: number; ty: number; t: number; dur: number } | null;
  pointAngle: number;
  alpha: number;
  dead: boolean;
  nextIdleAt: number;
  fallT: number;
}

interface Decal { prop: Exclude<Prop, null>; el: Element | null; dx: number; dy: number; x: number; y: number; until: number }
interface Confetti { x: number; y: number; vx: number; vy: number; c: string; life: number; r: number }

const now = () => performance.now();
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export class StickmanEngine {
  private ctx: CanvasRenderingContext2D;
  private sticks: Stick[] = [];
  private decals: Decal[] = [];
  private confetti: Confetti[] = [];
  private raf = 0;
  private last = 0;
  private nextId = 1;
  private cursor: Pt | null = null;
  private cursorV = 0;
  private lastCursorAt = 0;
  private lastInputAt = now();
  private lastSense = 0;
  private targets: Element[] = [];
  private lastTargetScan = 0;
  private color = "#f5f5f7";
  private w = 0;
  private h = 0;
  private dpr = 1;
  private running = false;
  private disposers: (() => void)[] = [];
  private nudged = new WeakSet<Element>();

  constructor(
    private canvas: HTMLCanvasElement,
    private settings: EngineSettings,
    private hooks: EngineHooks = {},
    private opts: { container?: HTMLElement | null; isTouch?: boolean } = {},
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
    this.resolveColor();
    this.populate();
    this.listen();
  }

  // ───────────────────────── lifecycle ─────────────────────────

  start() {
    if (this.running || !this.active()) return;
    this.running = true;
    this.last = now();
    const loop = (t: number) => {
      if (!this.running) return;
      const dt = Math.min((t - this.last) / 1000, 0.05);
      this.last = t;
      this.tick(dt, t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    this.disposers.forEach((d) => d());
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  update(settings: EngineSettings) {
    const countChanged = settings.maxActive !== this.settings.maxActive;
    this.settings = settings;
    this.resolveColor();
    if (!this.active()) {
      this.stop();
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    if (countChanged) {
      this.sticks = this.sticks.filter((s) => !s.resident);
      this.populate();
    }
    this.start();
  }

  resolveColor() {
    const c = this.settings.color.toLowerCase();
    if (c === "#f5f5f7" || c === "#ffffff") {
      const css = getComputedStyle(document.documentElement).getPropertyValue("--text").trim();
      this.color = css || c;
    } else this.color = this.settings.color;
  }

  private active() {
    if (!this.settings.enabled) return false;
    if (this.opts.isTouch && this.settings.mobileMode === "off") return false;
    return true;
  }

  private residentsWanted() {
    let n = this.settings.maxActive;
    if (this.opts.isTouch && this.settings.mobileMode === "reduced") n = Math.min(n, 1);
    if (this.opts.isTouch) n = Math.min(n, 2);
    return n;
  }

  // ───────────────────────── geometry ─────────────────────────

  private origin(): Pt {
    if (!this.opts.container) return { x: 0, y: 0 };
    const r = this.opts.container.getBoundingClientRect();
    return { x: r.left, y: r.top };
  }

  /** Converts a viewport rect to engine-local coordinates. */
  local(r: DOMRect): DOMRect {
    const o = this.origin();
    return new DOMRect(r.left - o.x, r.top - o.y, r.width, r.height);
  }

  private root(): ParentNode {
    return this.opts.container ?? document;
  }

  private ground(): number {
    if (!this.opts.container) {
      const g = document.querySelector("[data-stickman-ground]");
      if (g) {
        const r = g.getBoundingClientRect();
        if (r.height > 0 && r.top > 0) return r.top;
      }
    }
    return this.h - 1;
  }

  private height() {
    return 30 * this.settings.size * (this.opts.isTouch ? 0.85 : 1);
  }

  resize() {
    const box = this.opts.container?.getBoundingClientRect();
    this.w = box ? box.width : window.innerWidth;
    this.h = box ? box.height : window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const s of this.sticks) if (s.resident) s.homeX = Math.min(s.homeX, this.w - 20);
  }

  // ───────────────────────── population ─────────────────────────

  private spawn(x: number, y: number, resident: boolean): Stick {
    const s: Stick = {
      id: this.nextId++, x, y, dir: Math.random() > 0.5 ? 1 : -1, pose: "idle", phase: Math.random() * 10, prop: null,
      state: "Idle", steps: [], stepT: 0, resident, homeX: x, busyWith: null, purpose: null, hop: null, pointAngle: 2,
      alpha: resident ? 1 : 0, dead: false, nextIdleAt: now() + 2000 + Math.random() * 4000, fallT: 0,
    };
    this.sticks.push(s);
    return s;
  }

  private populate() {
    const want = this.residentsWanted();
    const have = this.sticks.filter((s) => s.resident).length;
    const g = this.ground();
    for (let i = have; i < want; i++) {
      // spread residents along the bottom edge, away from the very corners
      const slot = (i + 1) / (want + 1);
      const x = Math.round(this.w * (0.12 + slot * 0.76) + (Math.random() - 0.5) * 60);
      this.spawn(x, g, true);
    }
  }

  private free(prefer?: Pt): Stick | null {
    const avail = this.sticks.filter((s) => !s.dead && !s.purpose && s.fallT <= 0);
    if (!avail.length) return null;
    if (!prefer) return avail[0]!;
    return avail.sort((a, b) => dist(a, prefer) - dist(b, prefer))[0]!;
  }

  /** A free resident or, if none, a temporary helper that pops in at `at`. */
  private recruit(at: Pt | null): Stick | null {
    const s = this.free(at ?? undefined);
    if (s) return s;
    const temps = this.sticks.filter((x) => !x.resident).length;
    if (temps >= 4) return null;
    const p = at ?? { x: this.w - 40, y: this.ground() };
    return this.spawn(p.x, p.y, false);
  }

  private assign(s: Stick, purpose: string, steps: Step[], el: Element | null = null) {
    s.purpose = purpose;
    s.busyWith = el;
    s.steps = steps;
    s.stepT = 0;
    s.hop = null;
    s.pose = "idle";
  }

  private home(s: Stick): Step[] {
    return [
      { kind: "goto", to: () => ({ x: s.resident ? s.homeX : this.w + 30, y: this.ground() }), gait: s.resident ? "walk" : "run", state: "Returning" },
      { kind: "do", fn: (x) => { x.purpose = null; x.busyWith = null; x.prop = null; if (!x.resident) x.dead = true; } },
    ];
  }

  // ───────────────────────── input & sensors ─────────────────────────

  private listen() {
    const onMove = (e: PointerEvent) => {
      const o = this.origin();
      const p = { x: e.clientX - o.x, y: e.clientY - o.y };
      const t = now();
      if (this.cursor) {
        const dt = Math.max(t - this.lastCursorAt, 1);
        this.cursorV = this.cursorV * 0.6 + (dist(p, this.cursor) / dt) * 1000 * 0.4;
      }
      this.cursor = p;
      this.lastCursorAt = t;
      this.lastInputAt = t;
      this.wake();
    };
    const onDown = (e: PointerEvent) => {
      onMove(e);
      if (e.pointerType !== "mouse") {
        // Tap interactions: treat the tapped element as approached immediately.
        const el = (e.target as Element | null)?.closest?.("[data-stickman]");
        if (el) this.approach(el, true);
      }
      this.pokeAt(this.cursor!);
    };
    const onScroll = () => {
      this.lastInputAt = now();
      this.wake();
    };
    const onResize = () => this.resize();
    const onVis = () => (document.hidden ? this.stop() : this.start());
    const target: EventTarget = this.opts.container ?? window;
    target.addEventListener("pointermove", onMove as EventListener, { passive: true });
    target.addEventListener("pointerdown", onDown as EventListener, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    this.disposers.push(() => {
      target.removeEventListener("pointermove", onMove as EventListener);
      target.removeEventListener("pointerdown", onDown as EventListener);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    });
  }

  private wake() {
    for (const s of this.sticks) {
      if (s.state === "Sleeping") {
        s.pose = "stretch";
        s.state = "Idle";
        s.nextIdleAt = now() + 1800;
      }
    }
  }

  private kindEnabled(kind: string | null) {
    if (kind === "cart") return this.settings.cartInteractions;
    if (kind === "checkout") return this.settings.checkoutInteractions;
    if (kind === "wishlist") return this.settings.wishlistInteractions;
    return true;
  }

  private sense(t: number) {
    if (t - this.lastSense < 100) return;
    this.lastSense = t;
    if (t - this.lastTargetScan > 1000) {
      this.targets = Array.from(this.root().querySelectorAll("[data-stickman]"));
      this.lastTargetScan = t;
    }
    // Release perched figures whose element is gone or whose cursor left.
    if (!this.cursor || t - this.lastCursorAt > 4000) return;
    if (this.cursorV > 2600 * this.settings.intensity) return; // user is just sweeping past
    const R = this.settings.detectionRadius;
    let best: { el: Element; d: number } | null = null;
    for (const el of this.targets) {
      const kind = el.getAttribute("data-stickman");
      if (kind === "discount" || !this.kindEnabled(kind)) continue;
      const r = this.local(el.getBoundingClientRect());
      if (r.width === 0 || r.bottom < 0 || r.top > this.h || r.right < 0 || r.left > this.w) continue;
      const dx = Math.max(r.left - this.cursor.x, 0, this.cursor.x - r.right);
      const dy = Math.max(r.top - this.cursor.y, 0, this.cursor.y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d <= R && (!best || d < best.d)) best = { el, d };
    }
    if (best) {
      const kind = best.el.getAttribute("data-stickman");
      if (kind === "checkout") this.checkoutApproach(best.el);
      else this.approach(best.el, false);
    }
  }

  private cursorNear(el: Element, factor = 1.25) {
    if (!this.cursor) return false;
    const r = this.local(el.getBoundingClientRect());
    const R = this.settings.detectionRadius * factor;
    const dx = Math.max(r.left - this.cursor.x, 0, this.cursor.x - r.right);
    const dy = Math.max(r.top - this.cursor.y, 0, this.cursor.y - r.bottom);
    return Math.hypot(dx, dy) <= R;
  }

  private targetPoint(name: "cart" | "wishlist" | "theme"): Pt | null {
    const el = this.root().querySelector(`[data-stickman-target="${name}"]`);
    if (!el) return null;
    const r = this.local(el.getBoundingClientRect());
    if (r.width === 0) return null;
    return { x: r.left + r.width / 2, y: r.bottom };
  }

  // ───────────────────────── behaviours ─────────────────────────

  /** Cursor approaches an Add-to-Cart (or similar) button: notice → turn → run → climb → point → wait. */
  approach(el: Element, fast: boolean) {
    if (this.sticks.some((s) => s.busyWith === el)) return;
    const r0 = this.local(el.getBoundingClientRect());
    const s = this.free({ x: r0.left, y: r0.bottom });
    if (!s) return;
    const side: "l" | "r" = s.x < r0.left + r0.width / 2 ? "l" : "r";
    const rect = () => this.local(el.getBoundingClientRect());
    const foot = () => {
      const r = rect();
      return r.width ? { x: side === "l" ? r.left - 5 : r.right + 5, y: r.bottom } : null;
    };
    const top = () => {
      const r = rect();
      return r.width ? { x: side === "l" ? r.left + 9 : r.right - 9, y: r.top } : null;
    };
    const cart = () => this.targetPoint("cart") ?? { x: this.w - 30, y: 20 };
    let lastNear = now();
    this.assign(s, "approach", [
      { kind: "wait", ms: fast ? 120 : 380, pose: "observe", face: () => this.cursor, state: "Observing" },
      { kind: "goto", to: foot, gait: "run" },
      { kind: "climb", to: () => { const f = foot(); const t = top(); return f && t ? { x: f.x, y: t.y } : null; } },
      { kind: "goto", to: top, gait: "walk", arrive: 2 },
      {
        kind: "until",
        pose: "point",
        pointAt: cart,
        state: "Observing",
        timeout: 9000,
        test: () => {
          if (!el.isConnected) return true;
          if (this.cursorNear(el)) lastNear = now();
          return now() - lastNear > 1400;
        },
      },
      ...this.home(s),
    ], el);
  }

  /** Add-to-cart confirmed: a package appears, gets picked up and is carried to the cart icon. */
  cart(from: DOMRect | null) {
    if (!this.active() || !this.settings.cartInteractions) return;
    const start = from ? this.local(from) : null;
    const startPt = start ? { x: start.left + start.width / 2, y: start.top } : null;
    // Prefer the figure already perched on that button.
    let s = this.sticks.find((x) => x.purpose === "approach" && x.busyWith && startPt && dist(x, startPt) < 160) ?? null;
    s ??= this.recruit(startPt);
    if (!s) {
      this.hooks.onCartDrop?.();
      return;
    }
    if (!s.resident && startPt) {
      s.x = startPt.x;
      s.y = startPt.y;
    }
    const cart = () => this.targetPoint("cart") ?? { x: this.w - 30, y: 24 };
    this.assign(s, "courier", [
      { kind: "wait", ms: 260, pose: "interact", state: "Interacting" },
      { kind: "do", fn: (x) => (x.prop = "package") },
      { kind: "goto", to: cart, gait: "carry", state: "Carrying" },
      { kind: "wait", ms: 240, pose: "interact", state: "Interacting" },
      { kind: "do", fn: (x) => { x.prop = null; this.hooks.onCartDrop?.(); } },
      { kind: "wait", ms: 900, pose: "celebrate", state: "Celebrating" },
      ...this.home(s),
    ]);
  }

  wishlist(from: DOMRect | null) {
    if (!this.active() || !this.settings.wishlistInteractions) return;
    const start = from ? this.local(from) : null;
    const p = start ? { x: start.left + start.width / 2, y: start.top } : null;
    const s = this.recruit(p);
    if (!s) return;
    if (!s.resident && p) Object.assign(s, p);
    const target = () => this.targetPoint("wishlist") ?? this.targetPoint("cart") ?? { x: this.w - 80, y: 24 };
    this.assign(s, "wishlist", [
      { kind: "do", fn: (x) => (x.prop = "heart") },
      { kind: "goto", to: target, gait: "carry", state: "Carrying" },
      { kind: "wait", ms: 300, pose: "interact", state: "Interacting" },
      { kind: "do", fn: (x) => (x.prop = null) },
      { kind: "wait", ms: 600, pose: "celebrate", state: "Celebrating" },
      ...this.home(s),
    ]);
  }

  /** Two figures bring a package and a receipt to the checkout button, which gently responds. */
  checkoutApproach(el: Element) {
    if (this.sticks.some((s) => s.busyWith === el)) return;
    const rect = () => this.local(el.getBoundingClientRect());
    const r0 = rect();
    const a = this.recruit({ x: r0.left, y: r0.bottom });
    if (!a) return;
    a.busyWith = el;
    a.purpose = "checkout";
    const b = this.recruit({ x: r0.right, y: r0.bottom });
    const corner = (left: boolean) => () => {
      const r = rect();
      return r.width ? { x: left ? r.left + 12 : r.right - 12, y: r.top } : null;
    };
    let lastNear = now();
    const waitAway = (): Step => ({
      kind: "until", pose: "point", timeout: 8000, pointAt: () => { const r = rect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
      test: () => { if (!el.isConnected) return true; if (this.cursorNear(el)) lastNear = now(); return now() - lastNear > 1500; },
    });
    const drop = (prop: "package" | "receipt", left: boolean): Step => ({
      kind: "do",
      fn: (x) => {
        x.prop = null;
        const r = rect();
        this.decals.push({ prop, el, dx: left ? 26 : r.width - 26, dy: 0, x: 0, y: 0, until: now() + 9000 });
        this.nudge(el);
      },
    });
    this.assign(a, "checkout", [
      { kind: "do", fn: (x) => (x.prop = "package") },
      { kind: "goto", to: corner(true), gait: "carry", state: "Carrying" },
      { kind: "wait", ms: 220, pose: "interact", state: "Interacting" },
      drop("package", true),
      waitAway(),
      ...this.home(a),
    ], el);
    if (b) {
      this.assign(b, "checkout", [
        { kind: "wait", ms: 260, pose: "observe", state: "Observing" },
        { kind: "do", fn: (x) => (x.prop = "receipt") },
        { kind: "goto", to: corner(false), gait: "carry", state: "Carrying" },
        { kind: "wait", ms: 220, pose: "interact", state: "Interacting" },
        drop("receipt", false),
        waitAway(),
        ...this.home(b),
      ], el);
    }
  }

  private nudge(el: Element) {
    if (this.nudged.has(el)) return;
    this.nudged.add(el);
    el.classList.add("nx-nudge");
    setTimeout(() => {
      el.classList.remove("nx-nudge");
      this.nudged.delete(el);
    }, 700);
  }

  /** Celebration after a successful demo checkout. */
  celebrate(at?: DOMRect | null) {
    if (!this.active()) return;
    const r = at ? this.local(at) : null;
    const cx = r ? r.left + r.width / 2 : this.w / 2;
    const cy = r ? r.bottom : this.ground();
    for (let i = 0; i < 3; i++) {
      const s = this.recruit({ x: cx, y: cy });
      if (!s) break;
      const spot = { x: cx + (i - 1) * 42, y: cy };
      this.assign(s, "celebrate", [
        { kind: "goto", to: () => spot, gait: "run" },
        { kind: "wait", ms: 2600 + i * 150, pose: "celebrate", state: "Celebrating" },
        ...this.home(s),
      ]);
    }
    this.burst(cx, cy - 40, 70);
  }

  burst(x: number, y: number, n: number) {
    const colors = ["#8B5CF6", "#A3FF78", "#528BFF", "#F5F5F7", "#FFC857"];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 120 + Math.random() * 260;
      this.confetti.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, c: colors[i % colors.length]!, life: 1.6 + Math.random(), r: 2 + Math.random() * 2.5 });
    }
  }

  /** Search: an investigator stands on the field with a magnifying glass until it loses focus. */
  search(rect: DOMRect, isActive: () => boolean) {
    if (!this.active()) return;
    const r0 = this.local(rect);
    const s = this.free({ x: r0.left, y: r0.bottom });
    if (!s) return;
    const spot = () => ({ x: this.local(rect).left + 26, y: this.local(rect).top });
    let discovered = false;
    this.assign(s, "search", [
      { kind: "goto", to: spot, gait: "run" },
      { kind: "do", fn: (x) => (x.prop = "magnifier") },
      {
        kind: "until", pose: "interact", state: "Interacting", timeout: 20000,
        test: () => {
          if (!discovered) { discovered = true; this.hooks.onDiscover?.("search-detective"); }
          return !isActive();
        },
      },
      { kind: "do", fn: (x) => (x.prop = null) },
      ...this.home(s),
    ]);
  }

  /** Night mode: a figure carries a little lamp to the theme switch and turns it off. */
  nightLamp(rect: DOMRect | null) {
    if (!this.active()) return;
    const p = rect ? this.local(rect) : null;
    const target = p ? { x: p.left + p.width / 2, y: p.bottom } : this.targetPoint("theme") ?? { x: this.w - 120, y: 24 };
    const s = this.recruit(null);
    if (!s) return;
    this.assign(s, "night", [
      { kind: "do", fn: (x) => (x.prop = "lamp") },
      { kind: "goto", to: () => target, gait: "carry", state: "Carrying" },
      { kind: "wait", ms: 700, pose: "interact", state: "Interacting" },
      { kind: "do", fn: (x) => { x.prop = null; this.hooks.onDiscover?.("night-lamp"); } },
      { kind: "wait", ms: 500, pose: "observe", state: "Observing" },
      ...this.home(s),
    ]);
  }

  /** Discount: a figure delivers a % tag beside a discounted element. */
  discount(el: Element) {
    if (!this.active()) return;
    const rect = () => this.local(el.getBoundingClientRect());
    const r0 = rect();
    const s = this.free({ x: r0.right, y: r0.bottom });
    if (!s) return;
    this.assign(s, "discount", [
      { kind: "do", fn: (x) => (x.prop = "tag") },
      { kind: "goto", to: () => { const r = rect(); return r.width ? { x: r.right - 18, y: r.top } : null; }, gait: "carry", state: "Carrying" },
      { kind: "wait", ms: 260, pose: "interact", state: "Interacting" },
      { kind: "do", fn: (x) => { x.prop = null; const r = rect(); this.decals.push({ prop: "tag", el, dx: r.width - 30, dy: 0, x: 0, y: 0, until: now() + 6000 }); } },
      { kind: "wait", ms: 500, pose: "celebrate", state: "Celebrating" },
      ...this.home(s),
    ], el);
  }

  private pokeAt(p: Pt) {
    const H = this.height();
    for (const s of this.sticks) {
      if (s.dead) continue;
      if (Math.abs(p.x - s.x) < H * 0.5 && p.y < s.y + 6 && p.y > s.y - H - 6) {
        const wasSleeping = s.state === "Sleeping";
        s.fallT = 1.1;
        s.steps = [];
        s.purpose = null;
        s.busyWith = null;
        s.prop = null;
        s.hop = null;
        this.hooks.onDiscover?.(wasSleeping ? "footer-nap" : "poke");
        this.burst(s.x, s.y - H, 10);
        return;
      }
    }
  }

  // ───────────────────────── simulation ─────────────────────────

  private idleBehaviour(s: Stick, t: number) {
    const g = this.ground();
    s.y += (g - s.y) * 0.2;
    if (t - this.lastInputAt > 45_000) {
      s.state = "Sleeping";
      s.pose = "sleep";
      return;
    }
    if (t < s.nextIdleAt) return;
    const f = this.settings.idleFrequency;
    s.nextIdleAt = t + (3000 + Math.random() * 6000) / Math.max(f, 0.15);
    if (Math.random() > Math.max(f, 0.05)) return;
    const roll = Math.random();
    if (roll < 0.4) {
      const nx = Math.max(24, Math.min(this.w - 24, s.homeX + (Math.random() - 0.5) * 220));
      s.homeX = nx;
      this.assign(s, "", [{ kind: "goto", to: () => ({ x: nx, y: this.ground() }), gait: "walk" }, { kind: "do", fn: (x) => (x.purpose = null) }]);
      s.purpose = null;
    } else if (roll < 0.65) {
      s.steps = [{ kind: "wait", ms: 3500, pose: "sit" }];
    } else if (roll < 0.85) {
      s.steps = [{ kind: "wait", ms: 2200, pose: "stretch" }];
    } else {
      s.steps = [{ kind: "wait", ms: 1500, pose: "observe", face: () => this.cursor, state: "Observing" }];
    }
    s.stepT = 0;
  }

  private stepFigure(s: Stick, dt: number, t: number) {
    const speed = this.settings.speed;
    s.phase += dt * 9 * speed;

    if (s.fallT > 0) {
      s.fallT -= dt;
      s.pose = s.fallT > 0.45 ? "fall" : "stretch";
      s.state = "Jumping";
      s.y += (this.ground() - s.y) * 0.3;
      return;
    }

    const step = s.steps[0];
    if (!step) {
      s.state = s.state === "Sleeping" ? "Sleeping" : "Idle";
      if (s.state !== "Sleeping") s.pose = "idle";
      if (!s.purpose) this.idleBehaviour(s, t);
      return;
    }
    s.stepT += dt * 1000;
    const next = () => {
      s.steps.shift();
      s.stepT = 0;
      s.hop = null;
    };

    switch (step.kind) {
      case "do":
        step.fn(s);
        next();
        return;
      case "wait":
      case "until": {
        s.pose = step.pose;
        s.state = step.state ?? (step.pose === "celebrate" ? "Celebrating" : step.pose === "interact" ? "Interacting" : step.pose === "observe" ? "Observing" : "Idle");
        const f = step.face?.();
        if (f) s.dir = f.x >= s.x ? 1 : -1;
        const pa = step.pointAt?.();
        if (pa) {
          s.dir = pa.x >= s.x ? 1 : -1;
          const sh = { x: s.x, y: s.y - this.height() * 0.72 };
          s.pointAngle = Math.atan2((pa.x - sh.x) * s.dir, pa.y - sh.y);
        }
        if (step.kind === "wait" ? s.stepT >= step.ms : step.test() || s.stepT >= step.timeout) next();
        return;
      }
      case "climb": {
        const to = step.to();
        if (!to) return next();
        s.pose = "climb";
        s.state = "Climbing";
        s.x += (to.x - s.x) * 0.3;
        const v = 85 * speed * dt;
        if (Math.abs(to.y - s.y) <= v) {
          s.y = to.y;
          next();
        } else s.y += Math.sign(to.y - s.y) * v;
        return;
      }
      case "goto": {
        const to = step.to();
        if (!to) return next();
        const gaitSpeed = step.gait === "walk" ? 55 : step.gait === "carry" ? 190 : 215;
        const v = gaitSpeed * speed * Math.max(0.6, this.settings.intensity);
        const d = dist(s, to);
        if (d <= (step.arrive ?? 3)) {
          s.x = to.x;
          s.y = to.y;
          return next();
        }
        s.dir = to.x >= s.x ? 1 : -1;
        const vertical = Math.abs(to.y - s.y) > 18;
        if (vertical || s.hop) {
          // Bound in parabolic hops of ≤170px toward the target.
          if (!s.hop) {
            const k = Math.min(1, 170 / d);
            const tx = s.x + (to.x - s.x) * k;
            const ty = s.y + (to.y - s.y) * k;
            const len = Math.hypot(tx - s.x, ty - s.y);
            s.hop = { sx: s.x, sy: s.y, tx, ty, t: 0, dur: Math.max(0.28, len / (v * 1.25)) };
          }
          const h = s.hop;
          h.t += dt / h.dur;
          const k = Math.min(h.t, 1);
          s.x = h.sx + (h.tx - h.sx) * k;
          s.y = h.sy + (h.ty - h.sy) * k;
          s.pose = step.gait === "carry" ? "carry" : "jump";
          s.state = step.state ?? (step.gait === "carry" ? "Carrying" : "Jumping");
          if (k >= 1) s.hop = null;
        } else {
          s.x += ((to.x - s.x) / d) * Math.min(v * dt, d);
          s.y += ((to.y - s.y) / d) * Math.min(v * dt, d);
          s.pose = step.gait === "walk" ? "walk" : step.gait === "carry" ? "carry" : "run";
          s.state = step.state ?? (step.gait === "walk" ? "Walking" : step.gait === "carry" ? "Carrying" : "Running");
        }
        return;
      }
    }
  }

  private lastStatesEmit = 0;

  private tick(dt: number, t: number) {
    this.sense(t);
    this.populate();
    for (const s of this.sticks) {
      this.stepFigure(s, dt, t);
      s.alpha = Math.min(1, s.alpha + dt * 4);
    }
    this.sticks = this.sticks.filter((s) => !s.dead);
    this.decals = this.decals.filter((d) => d.until > t && (!d.el || d.el.isConnected));
    this.draw(dt, t);
    if (this.hooks.onStates && t - this.lastStatesEmit > 200) {
      this.lastStatesEmit = t;
      this.hooks.onStates(this.sticks.map((s) => ({ id: s.id, state: s.state })));
    }
  }

  private draw(dt: number, t: number) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    const H = this.height();
    const style = { color: this.color, accent: "#A3FF78", height: H, accessory: this.settings.accessory };

    for (const d of this.decals) {
      let x = d.x, y = d.y;
      if (d.el) {
        const r = this.local(d.el.getBoundingClientRect());
        x = r.left + d.dx;
        y = r.top + d.dy;
      }
      const fade = Math.min(1, (d.until - t) / 600);
      ctx.globalAlpha = fade;
      drawFigureProp(ctx, d.prop, x, y, style, t);
    }

    for (const s of this.sticks) {
      let yOff = 0;
      if (s.hop) yOff = -Math.sin(Math.min(s.hop.t, 1) * Math.PI) * Math.min(46, 18 + Math.hypot(s.hop.tx - s.hop.sx, s.hop.ty - s.hop.sy) * 0.22);
      ctx.globalAlpha = s.alpha;
      drawFigure(ctx, s.x, s.y + yOff, s.dir, poseAngles(s.pose, s.phase, s.pointAngle), style, s.prop, t / 1000);
      if (s.state === "Sleeping") {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.6 + Math.sin(t / 400) * 0.3;
        ctx.font = `600 ${Math.round(H * 0.33)}px system-ui`;
        ctx.fillText("z", s.x + H * 0.3, s.y - H * 0.5 - ((t / 40) % 10));
      }
    }

    ctx.globalAlpha = 1;
    for (const c of this.confetti) {
      c.vy += 520 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= 0.985;
      c.life -= dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.c;
      ctx.fillRect(c.x, c.y, c.r, c.r * 1.6);
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < this.h + 20);
    ctx.globalAlpha = 1;
  }
}

/** Draws a standalone prop (dropped decal). Reuses the figure's prop renderer via a fake pair of hands. */
function drawFigureProp(ctx: CanvasRenderingContext2D, prop: Exclude<Prop, null>, x: number, y: number, style: { color: string; accent: string; height: number; accessory: Accessory }, t: number) {
  // Render a zero-length "figure" whose hands sit exactly at (x, y): only the prop is visible.
  ctx.save();
  ctx.translate(x, y);
  const hands = { x: 0, y: 0 };
  // inline minimal version of prop drawing to avoid exporting internals
  const s = style.height * 0.34;
  ctx.lineWidth = Math.max(1.2, style.height * 0.05);
  if (prop === "package") {
    ctx.fillStyle = "#d6a26b";
    ctx.fillRect(hands.x - s * 0.55, hands.y - s * 0.95, s * 1.1, s * 0.95);
    ctx.strokeStyle = "#8a5a2b";
    ctx.strokeRect(hands.x - s * 0.55, hands.y - s * 0.95, s * 1.1, s * 0.95);
  } else if (prop === "receipt") {
    ctx.fillStyle = "#f5f5f7";
    ctx.fillRect(-s * 0.35, -s * 1.1, s * 0.7, s * 1.1);
    ctx.strokeStyle = "#9295a5";
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, -s * 1.1 + i * s * 0.25);
      ctx.lineTo(s * 0.22, -s * 1.1 + i * s * 0.25);
      ctx.stroke();
    }
  } else if (prop === "tag") {
    ctx.fillStyle = "#a3ff78";
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, -s * 0.9);
    ctx.lineTo(s * 0.35, -s * 0.9);
    ctx.lineTo(s * 0.7, -s * 0.45);
    ctx.lineTo(s * 0.35, 0);
    ctx.lineTo(-s * 0.6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#08090d";
    ctx.font = `bold ${Math.round(s * 0.7)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("%", -s * 0.08, -s * 0.45);
  } else if (prop === "heart") {
    ctx.fillStyle = "#8b5cf6";
    ctx.beginPath();
    ctx.arc(-s * 0.2, -s * 0.5, s * 0.25, 0, Math.PI * 2);
    ctx.arc(s * 0.2, -s * 0.5, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  void t;
  ctx.restore();
}
