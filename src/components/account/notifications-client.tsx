"use client";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Bell } from "lucide-react";
import { api } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";
import { StickLoader } from "@/stickmen/scenes";
import { cn } from "@/lib/utils";

interface N { id: string; title: string; body: string; href: string | null; read: boolean; createdAt: string }

export function NotificationsClient() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => api<{ items: N[]; unread: number }>("/api/account/notifications") });
  const mark = useMutation({
    mutationFn: (id?: string) => api("/api/account/notifications", { method: "POST", json: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  if (q.isLoading) return <StickLoader className="py-20" />;
  const items = q.data?.items ?? [];
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[13px] text-ink-2">{q.data?.unread ?? 0} unread</p>
        <Button size="sm" variant="quiet" disabled={!q.data?.unread} state={mark.isPending ? "loading" : "idle"} onClick={() => mark.mutate(undefined)} icon={<CheckCheck className="h-4 w-4" />}>
          Mark all read
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line-strong p-10 text-center text-ink-2">Nothing yet.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id} className={cn("flex gap-3 rounded-3xl border p-4", n.read ? "border-line" : "border-violet/40 bg-violet/[0.06]")}>
              <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", n.read ? "bg-surface-2 text-ink-2" : "bg-violet text-white")}><Bell className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.title}</p>
                <p className="text-[13.5px] text-ink-2">{n.body}</p>
                <div className="mt-1 flex gap-3 text-[12px]">
                  <span className="text-ink-2">{new Date(n.createdAt).toLocaleString()}</span>
                  {n.href && <Link href={n.href} onClick={() => !n.read && mark.mutate(n.id)} className="font-semibold text-violet hover:underline">Open</Link>}
                  {!n.read && <button onClick={() => mark.mutate(n.id)} className="font-semibold text-ink-2 hover:text-ink">Mark read</button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
