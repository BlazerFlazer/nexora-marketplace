"use client";
import Link from "next/link";
import { useApp } from "@/components/providers/app-context";

export function Logo({ compact }: { compact?: boolean }) {
  const { branding } = useApp();
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label={`${branding.name} home`}>
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-[11px] bg-ink text-bg">
        {branding.logoText.toUpperCase() !== "NX" ? (
          <span className="font-display text-[13px] font-bold tracking-tight">{branding.logoText}</span>
        ) : (
        <svg viewBox="0 0 36 36" className="h-9 w-9" aria-hidden>
          <path d="M9 26 V10 L27 26 V10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="transition-all duration-500 group-hover:[stroke-dasharray:4_3]" />
          <circle cx="27" cy="10" r="2.6" className="fill-mint transition-transform duration-500 group-hover:translate-y-[16px]" />
        </svg>
        )}
      </span>
      {!compact && <span className="font-display text-[19px] font-bold tracking-[-0.04em]">{branding.name}</span>}
    </Link>
  );
}
