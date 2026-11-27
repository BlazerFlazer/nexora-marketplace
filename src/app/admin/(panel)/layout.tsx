import type { Metadata } from "next";
import { pageAdmin } from "@/lib/auth/session";
import { ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { AdminShell } from "@/components/admin/shell";

export const metadata: Metadata = { title: { default: "Control", template: "%s · NEXORA Control" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await pageAdmin();
  return (
    <AdminShell admin={{ name: admin.name, email: admin.email, role: admin.role, roleLabel: ROLE_LABELS[admin.role], permissions: ROLE_PERMISSIONS[admin.role] }}>
      {children}
    </AdminShell>
  );
}
