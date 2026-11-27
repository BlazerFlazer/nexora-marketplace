import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth/session";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Control sign-in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLogin() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]" data-admin>
      <div className="relative hidden overflow-hidden border-r border-line bg-bg-2 lg:block">
        <div className="blueprint absolute inset-0 opacity-70" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-2">NEXORA / Control</p>
          <div>
            <p className="font-display text-6xl font-bold leading-[0.9] tracking-[-0.05em]">Run the<br />living store.</p>
            <p className="mt-5 max-w-sm text-ink-2">Catalog, demo orders, people, content and the Living World — all from one place. Every privileged action is permission-checked on the server and written to the audit log.</p>
          </div>
          <p className="text-[12px] text-ink-2">Demonstration mode is enforced. No real payments, refunds or shipments can be initiated.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <AdminLoginForm />
      </div>
    </main>
  );
}
