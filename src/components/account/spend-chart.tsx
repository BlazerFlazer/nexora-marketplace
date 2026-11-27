"use client";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/components/providers/app-context";

export function SpendChart({ data }: { data: { category: string; total: number }[] }) {
  const { money } = useApp();
  return (
    <div className="mt-4 h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <XAxis dataKey="category" tick={{ fill: "var(--text-2)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "var(--text-2)", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={{ background: "var(--bg-2)", border: "1px solid var(--line-strong)", borderRadius: 12 }} formatter={(v) => money(Number(v))} />
          <Bar dataKey="total" fill="var(--violet)" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
