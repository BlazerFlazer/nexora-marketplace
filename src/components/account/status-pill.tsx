import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  PENDING: "bg-surface-2 text-ink-2",
  CONFIRMED: "bg-blue/15 text-blue",
  PROCESSING: "bg-violet/15 text-violet",
  PACKED: "bg-violet/15 text-violet",
  SHIPPED_SIMULATED: "bg-warn/15 text-warn",
  DELIVERED_SIMULATED: "bg-mint/15 text-mint",
  CANCELLED: "bg-danger/15 text-danger",
  REFUNDED_SIMULATED: "bg-danger/15 text-danger",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold", TONES[status] ?? TONES.PENDING)}><span className="h-1.5 w-1.5 rounded-full bg-current" />{label}</span>;
}
