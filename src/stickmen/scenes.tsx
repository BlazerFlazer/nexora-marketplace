"use client";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * SVG stickman vignettes for contextual states (loading, empty cart, 404, error, compare,
 * order delivery, scroll indicator). Pure CSS animation, so they respect prefers-reduced-motion
 * through the global rule and cost nothing when off-screen.
 */

function Figure({
  x,
  y,
  s = 1,
  className,
  arms = "down",
  legs = "stand",
  children,
  flip,
  style,
}: {
  x: number;
  y: number;
  s?: number;
  className?: string;
  arms?: "down" | "up" | "forward" | "hold" | "point" | "brow";
  legs?: "stand" | "walk" | "sit" | "kneel";
  children?: ReactNode;
  flip?: boolean;
  style?: CSSProperties;
}) {
  const armPaths = {
    down: "M0 -21 L-5 -12 M0 -21 L5 -12",
    up: "M0 -21 L-6 -31 M0 -21 L6 -31",
    forward: "M0 -21 L8 -18 M0 -21 L9 -15",
    hold: "M0 -21 L7 -16 L11 -20 M0 -21 L6 -14 L11 -16",
    point: "M0 -21 L11 -26 M0 -21 L-4 -13",
    brow: "M0 -21 L5 -26 L2 -30 M0 -21 L-5 -12",
  }[arms];
  const legPaths = {
    stand: "M0 -10 L-4 0 M0 -10 L4 0",
    walk: "M0 -10 L-6 0 M0 -10 L5 -1",
    sit: "M0 -10 L8 -9 L9 0 M0 -10 L7 -8 L6 0",
    kneel: "M0 -10 L6 -5 L1 0 M0 -10 L-5 -1",
  }[legs];
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} className={className} style={style}>
      <g stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={legPaths} />
        <path d="M0 -10 L0 -23" />
        <path d={armPaths} />
      </g>
      <circle cx={0} cy={-27} r={3.6} fill="currentColor" />
      {children}
    </g>
  );
}

export function StickLoader({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center gap-3 text-ink", className)}>
      <svg viewBox="0 0 120 50" className="h-14 w-32" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={20 + i * 18} y={30} width={12} height={8} rx={2} className="fill-violet nx-build" style={{ animationDelay: `${i * 0.25}s` }} />
        ))}
        <g className="nx-carry">
          <Figure x={14} y={46} s={0.9} arms="hold" legs="walk">
            <rect x={8} y={-24} width={8} height={6} rx={1} className="fill-mint" />
          </Figure>
        </g>
        <Figure x={104} y={46} s={0.9} arms="up" className="nx-cheer" flip />
        <line x1={6} x2={114} y1={46} y2={46} className="stroke-line-strong" strokeWidth={1} />
      </svg>
      <span className="kicker">{label}</span>
    </div>
  );
}

export function EmptyBoxScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={cn("h-40 w-56 text-ink", className)} aria-hidden>
      <ellipse cx={80} cy={100} rx={60} ry={5} className="fill-surface-2" />
      <path d="M48 62 L112 62 L108 98 L52 98 Z" className="fill-[#d6a26b]" />
      <path d="M48 62 L36 50 L96 50 L112 62" className="fill-[#e7b884]" />
      <path d="M112 62 L124 52 L104 48" className="fill-[#c48d55]" />
      <g className="nx-peek">
        <Figure x={70} y={64} s={1.1} arms="hold" legs="stand" />
      </g>
      <text x={120} y={30} className="fill-ink-2 nx-blink" fontSize={14} fontWeight={700}>?</text>
    </svg>
  );
}

export function NotFoundScene() {
  return (
    <svg viewBox="0 0 260 140" className="h-48 w-full max-w-md text-ink" aria-hidden>
      <defs>
        <radialGradient id="beam" cx="0" cy="0.5" r="1">
          <stop offset="0" stopColor="var(--mint)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--mint)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <line x1={10} x2={250} y1={128} y2={128} className="stroke-line-strong" />
      <g className="nx-search">
        <path d="M0 0 L120 -30 L120 30 Z" fill="url(#beam)" transform="translate(96 96)" className="nx-sweep" />
        <Figure x={88} y={128} s={1.6} arms="forward" legs="walk" />
      </g>
      <text x={160} y={70} fontSize={42} fontWeight={800} className="fill-surface-2 font-display">404</text>
    </svg>
  );
}

export function RepairScene() {
  return (
    <svg viewBox="0 0 220 120" className="h-40 w-full max-w-sm text-ink" aria-hidden>
      <rect x={30} y={40} width={120} height={44} rx={22} className="fill-surface-2 stroke-line-strong" />
      <path d="M70 40 L78 62 L70 84" className="stroke-danger" strokeWidth={2} fill="none" />
      <g className="nx-hammer" style={{ transformOrigin: "168px 70px" }}>
        <Figure x={170} y={104} s={1.4} arms="point" legs="kneel" flip />
      </g>
      <g className="nx-blink">
        <circle cx={82} cy={36} r={2} className="fill-warn" />
        <circle cx={88} cy={30} r={1.5} className="fill-warn" />
      </g>
    </svg>
  );
}

export function CompareScene() {
  return (
    <svg viewBox="0 0 220 90" className="h-24 w-56 text-ink" aria-hidden>
      <rect x={30} y={34} width={46} height={40} rx={8} className="fill-violet/30 stroke-violet" />
      <rect x={144} y={34} width={46} height={40} rx={8} className="fill-blue/30 stroke-blue" />
      <g className="nx-ponder">
        <Figure x={96} y={84} s={1.2} arms="brow" legs="stand" flip />
      </g>
      <g className="nx-ponder" style={{ animationDelay: ".6s" }}>
        <Figure x={124} y={84} s={1.2} arms="point" legs="stand" />
      </g>
      <line x1={10} x2={210} y1={84} y2={84} className="stroke-line-strong" />
    </svg>
  );
}

export function DeliveryScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 70" className={cn("h-16 w-full text-ink", className)} aria-hidden>
      <line x1={0} x2={240} y1={62} y2={62} className="stroke-line-strong" strokeDasharray="4 6" />
      <rect x={200} y={30} width={30} height={32} rx={3} className="fill-surface-2 stroke-line-strong" />
      <path d="M196 30 L215 16 L234 30" className="stroke-line-strong fill-none" />
      <g className="nx-deliver">
        <Figure x={20} y={62} s={1.1} arms="hold" legs="walk">
          <rect x={7} y={-25} width={9} height={8} rx={1} className="fill-[#d6a26b]" />
        </Figure>
      </g>
    </svg>
  );
}

export function ScrollIndicator({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="group flex flex-col items-center gap-2 text-ink-2 hover:text-ink" aria-label={label}>
      <svg viewBox="0 0 30 80" className="h-20 w-8 text-ink" aria-hidden>
        <line x1={15} x2={15} y1={8} y2={76} className="stroke-line-strong" strokeWidth={2} strokeLinecap="round" />
        <g className="nx-slide">
          <Figure x={15} y={30} s={0.7} arms="up" legs="stand" />
        </g>
      </svg>
      <span className="kicker">{label}</span>
    </button>
  );
}
