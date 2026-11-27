import type { Prisma, RoleKey } from "@prisma/client";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { PageHead } from "@/components/admin/ui";
import { UsersTable } from "@/components/admin/users-table";

export const metadata = { title: "Users" };

export default async function AdminUsers(props: PageProps<"/admin/users">) {
  const admin = await pageAdmin("users.view");
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const role = typeof sp.role === "string" && sp.role in ROLE_LABELS ? (sp.role as RoleKey) : undefined;
  const where: Prisma.UserWhereInput = {
    ...(role ? { role: { key: role } } : {}),
    ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [users, achievements] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, name: true, email: true, status: true, xp: true, createdAt: true, lastLoginAt: true, isSeeded: true, role: { select: { key: true } }, _count: { select: { orders: true } } },
    }),
    db.achievement.findMany({ orderBy: { xp: "asc" }, select: { key: true, name: true } }),
  ]);
  return (
    <div>
      <PageHead title="Users" sub="Roles are enforced on the server. Only a Super Admin can grant or revoke Super Admin, and the last active Super Admin is protected." />
      <UsersTable
        users={users.map((u) => ({ ...u, role: u.role.key, createdAt: u.createdAt.toISOString(), lastLoginAt: u.lastLoginAt?.toISOString() ?? null, orders: u._count.orders }))}
        q={q}
        role={role ?? ""}
        me={admin.id}
        canManage={can(admin.role, "users.manage")}
        canRoles={can(admin.role, "roles.manage")}
        isSuper={admin.role === "SUPER_ADMIN"}
        roleLabels={ROLE_LABELS}
        achievements={achievements}
      />
    </div>
  );
}
