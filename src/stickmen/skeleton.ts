/**
 * Procedural skeleton for the Living Stickmen. Pure functions: given a pose name and a phase,
 * produce joint angles; `drawFigure` renders them with Canvas 2D. No allocation-heavy work per frame.
 */
export type Pose =
  | "idle"
  | "observe"
  | "walk"
  | "run"
  | "jump"
  | "climb"
  | "carry"
  | "point"
  | "interact"
  | "celebrate"
  | "sit"
  | "stretch"
  | "sleep"
  | "fall"
  | "peek";

export type Prop = "package" | "heart" | "receipt" | "magnifier" | "tag" | "lamp" | null;
export type Accessory = "none" | "santa" | "scarf" | "party" | "sunglasses";

interface Limbs {
  lThigh: number; lShin: number; rThigh: number; rShin: number;
  lUpper: number; lFore: number; rUpper: number; rFore: number;
  lean: number; hipDrop: number; headTilt: number; bodyRot: number;
}

const S = Math.sin;
const C = Math.cos;

export function poseAngles(pose: Pose, p: number, pointAngle = -0.6): Limbs {
  const base: Limbs = { lThigh: 0.08, lShin: 0, rThigh: -0.08, rShin: 0, lUpper: 0.18, lFore: 0.1, rUpper: -0.18, rFore: -0.1, lean: 0, hipDrop: 0, headTilt: 0, bodyRot: 0 };
  switch (pose) {
    case "idle":
      return { ...base, lUpper: 0.15 + S(p * 0.5) * 0.03, rUpper: -0.15 - S(p * 0.5) * 0.03, hipDrop: S(p * 0.5) * 0.3 };
    case "observe":
      return { ...base, rUpper: -2.3, rFore: -1.4, headTilt: 0.18 + S(p * 0.8) * 0.05, lean: -0.05 };
    case "walk":
      return { ...base, lThigh: S(p) * 0.45, lShin: Math.max(0, -S(p)) * 0.6, rThigh: -S(p) * 0.45, rShin: Math.max(0, S(p)) * 0.6, lUpper: -S(p) * 0.4, rUpper: S(p) * 0.4, lFore: 0.2, rFore: 0.2, lean: 0.04, hipDrop: Math.abs(C(p)) * 0.6 };
    case "run":
    case "carry": {
      const r: Limbs = { ...base, lThigh: S(p) * 0.95, lShin: Math.max(0, -S(p)) * 1.5 + 0.2, rThigh: -S(p) * 0.95, rShin: Math.max(0, S(p)) * 1.5 + 0.2, lUpper: -S(p) * 0.9, rUpper: S(p) * 0.9, lFore: -1.3, rFore: -1.3, lean: 0.22, hipDrop: Math.abs(C(p)) * 1.2 };
      if (pose === "carry") return { ...r, lUpper: -1.25, lFore: -0.5, rUpper: -1.15, rFore: -0.6, lean: 0.1 };
      return r;
    }
    case "jump":
      return { ...base, lThigh: -1.1, lShin: 1.8, rThigh: -0.7, rShin: 1.5, lUpper: -2.5, rUpper: 2.4, lFore: 0.2, rFore: -0.2, lean: 0.1 };
    case "climb":
      return { ...base, lThigh: -0.9 - S(p) * 0.5, lShin: 1.6, rThigh: -0.9 + S(p) * 0.5, rShin: 1.6, lUpper: -2.9 + S(p) * 0.35, lFore: 0.3, rUpper: -2.9 - S(p) * 0.35, rFore: -0.3, lean: -0.05 };
    case "point":
      return { ...base, lUpper: pointAngle, lFore: 0, rUpper: -0.5, rFore: 1.9, headTilt: -0.1 + S(p * 2) * 0.04 };
    case "interact":
      return { ...base, lUpper: -1.4 + S(p * 2.4) * 0.35, lFore: -0.6, rUpper: -0.2, rFore: -0.3, lean: 0.08, headTilt: 0.15 };
    case "celebrate":
      return { ...base, lUpper: -2.55 + S(p * 3) * 0.3, rUpper: 2.55 - S(p * 3) * 0.3, lFore: 0.4, rFore: -0.4, lThigh: 0.25, rThigh: -0.25, hipDrop: Math.max(0, S(p * 3)) * -3 };
    case "sit":
      return { ...base, lThigh: -1.55, lShin: 1.4, rThigh: -1.45, rShin: 1.35, lUpper: 0.5, rUpper: 0.4, lFore: -0.9, rFore: -0.8, hipDrop: 9, lean: -0.08 };
    case "stretch":
      return { ...base, lUpper: -2.9 - S(p * 0.6) * 0.15, rUpper: 2.9 + S(p * 0.6) * 0.15, lFore: 0, rFore: 0, lean: S(p * 0.6) * 0.08 };
    case "sleep":
      return { ...base, bodyRot: -Math.PI / 2, lThigh: 0.2, rThigh: 0.1, lUpper: 0.6, rUpper: -0.1, headTilt: 0 };
    case "fall":
      return { ...base, bodyRot: Math.min(p * 2.5, Math.PI / 2) * -1, lUpper: -2.2, rUpper: -1.8, lThigh: -0.4, rThigh: 0.3 };
    case "peek":
      return { ...base, lean: 0.75, lUpper: 0.9, rUpper: 0.7, lFore: 0.2, rFore: 0.2, headTilt: 0.2 };
  }
}

export interface FigureStyle {
  color: string;
  accent: string;
  height: number;
  accessory: Accessory;
}

/** Draws one stick figure with its feet at (x, y). `dir` is 1 (facing right) or -1. */
export function drawFigure(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1, a: Limbs, style: FigureStyle, prop: Prop, t: number) {
  const H = style.height;
  const thigh = H * 0.25, shin = H * 0.23, upper = H * 0.19, fore = H * 0.17;
  ctx.save();
  ctx.translate(x, y);
  if (a.bodyRot) {
    ctx.translate(0, -H * 0.05);
    ctx.rotate(a.bodyRot * dir);
  }
  ctx.scale(dir, 1);
  ctx.strokeStyle = style.color;
  ctx.fillStyle = style.color;
  ctx.lineWidth = Math.max(1.6, H * 0.075);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const hipY = -(thigh + shin) + a.hipDrop;
  const hip = { x: 0, y: hipY };
  const torso = H * 0.32;
  const neck = { x: hip.x + S(a.lean) * torso, y: hip.y - C(a.lean) * torso };

  const limb = (ox: number, oy: number, a1: number, l1: number, a2: number, l2: number) => {
    const kx = ox + S(a1) * l1, ky = oy + C(a1) * l1;
    const fx = kx + S(a1 + a2) * l2, fy = ky + C(a1 + a2) * l2;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    return { x: fx, y: fy };
  };

  // legs (shin angle measured relative to thigh; bending backwards)
  limb(hip.x, hip.y, a.lThigh, thigh, -a.lShin, shin);
  limb(hip.x, hip.y, a.rThigh, thigh, -a.rShin, shin);
  // torso
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(neck.x, neck.y);
  ctx.stroke();
  // arms from shoulder slightly below neck
  const sh = { x: neck.x - S(a.lean) * 2, y: neck.y + H * 0.04 };
  const handL = limb(sh.x, sh.y, a.lUpper, upper, a.lFore, fore);
  const handR = limb(sh.x, sh.y, a.rUpper, upper, a.rFore, fore);

  // head
  const r = H * 0.115;
  const head = { x: neck.x + S(a.lean + a.headTilt) * r * 1.25, y: neck.y - C(a.lean + a.headTilt) * r * 1.25 };
  ctx.beginPath();
  ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
  ctx.fill();

  drawAccessory(ctx, head.x, head.y, r, style, neck);
  if (prop) drawProp(ctx, prop, handL, handR, style, t);
  ctx.restore();
}

function drawAccessory(ctx: CanvasRenderingContext2D, hx: number, hy: number, r: number, style: FigureStyle, neck: { x: number; y: number }) {
  switch (style.accessory) {
    case "santa":
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(hx - r * 1.05, hy - r * 0.35);
      ctx.lineTo(hx + r * 1.05, hy - r * 0.35);
      ctx.lineTo(hx - r * 1.6, hy - r * 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(hx - r * 1.6, hy - r * 2.0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "party":
      ctx.fillStyle = style.accent;
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.8, hy - r * 0.6);
      ctx.lineTo(hx + r * 0.8, hy - r * 0.6);
      ctx.lineTo(hx + r * 0.2, hy - r * 2.4);
      ctx.closePath();
      ctx.fill();
      break;
    case "scarf":
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = r * 0.6;
      ctx.beginPath();
      ctx.moveTo(neck.x - r * 0.8, neck.y + r * 0.1);
      ctx.lineTo(neck.x + r * 0.8, neck.y + r * 0.1);
      ctx.lineTo(neck.x - r * 1.4, neck.y + r * 1.4);
      ctx.stroke();
      break;
    case "sunglasses":
      ctx.fillStyle = "#0b0b0f";
      ctx.fillRect(hx - r * 0.2, hy - r * 0.35, r * 1.25, r * 0.45);
      break;
  }
}

function drawProp(ctx: CanvasRenderingContext2D, prop: Exclude<Prop, null>, l: { x: number; y: number }, rr: { x: number; y: number }, style: FigureStyle, t: number) {
  const cx = (l.x + rr.x) / 2;
  const cy = Math.min(l.y, rr.y);
  const s = style.height * 0.34;
  ctx.save();
  ctx.lineWidth = Math.max(1.2, style.height * 0.05);
  switch (prop) {
    case "package":
      ctx.fillStyle = "#d6a26b";
      ctx.fillRect(cx - s * 0.55, cy - s * 0.95, s * 1.1, s * 0.95);
      ctx.strokeStyle = "#8a5a2b";
      ctx.strokeRect(cx - s * 0.55, cy - s * 0.95, s * 1.1, s * 0.95);
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.95);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      break;
    case "heart": {
      ctx.fillStyle = "#8b5cf6";
      const hy = cy - s * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, hy + s * 0.45);
      ctx.bezierCurveTo(cx - s * 0.9, hy - s * 0.1, cx - s * 0.35, hy - s * 0.75, cx, hy - s * 0.25);
      ctx.bezierCurveTo(cx + s * 0.35, hy - s * 0.75, cx + s * 0.9, hy - s * 0.1, cx, hy + s * 0.45);
      ctx.fill();
      break;
    }
    case "receipt":
      ctx.fillStyle = "#f5f5f7";
      ctx.fillRect(cx - s * 0.35, cy - s * 1.1, s * 0.7, s * 1.1);
      ctx.strokeStyle = "#9295a5";
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.22, cy - s * 1.1 + i * s * 0.25);
        ctx.lineTo(cx + s * 0.22, cy - s * 1.1 + i * s * 0.25);
        ctx.stroke();
      }
      break;
    case "magnifier": {
      const mx = l.x + 2, my = l.y - 2;
      ctx.strokeStyle = style.accent;
      ctx.beginPath();
      ctx.arc(mx + s * 0.35, my - s * 0.35, s * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(163,255,120,0.18)";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + s * 0.12, my - s * 0.12);
      ctx.stroke();
      break;
    }
    case "tag":
      ctx.fillStyle = "#a3ff78";
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.6, cy - s * 0.9);
      ctx.lineTo(cx + s * 0.35, cy - s * 0.9);
      ctx.lineTo(cx + s * 0.7, cy - s * 0.45);
      ctx.lineTo(cx + s * 0.35, cy);
      ctx.lineTo(cx - s * 0.6, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#08090d";
      ctx.font = `bold ${Math.round(s * 0.7)}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("%", cx - s * 0.08, cy - s * 0.45);
      break;
    case "lamp": {
      const on = Math.sin(t * 6) > -2;
      ctx.strokeStyle = style.color;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - s);
      ctx.stroke();
      ctx.fillStyle = on ? "#ffc857" : "#555";
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.45, cy - s);
      ctx.lineTo(cx + s * 0.45, cy - s);
      ctx.lineTo(cx + s * 0.25, cy - s * 1.4);
      ctx.lineTo(cx - s * 0.25, cy - s * 1.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}
