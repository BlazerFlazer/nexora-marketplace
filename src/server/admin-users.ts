import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/api";
import { can, canAssignRole, type RoleKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";

/** Guards shared by role changes and suspensions: the last active Super Admin can never be removed. */
async function assertNotLastSuperAdmin(userId: string) {
  const target = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
  if (target.role.key !== "SUPER_ADMIN") return;
  const others = await db.user.count({ where: { role: { key: "SUPER_ADMIN" }, status: "ACTIVE", NOT: { id: userId } } });
  if (others === 0) throw new HttpError(409, "This is the last active Super Admin and cannot be demoted or suspended.");
}

export async function setUserRole(actor: SessionUser, userId: string, to: RoleKey) {
  const target = await db.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!target) throw new HttpError(404, "User not found");
  if (!canAssignRole(actor.role, target.role.key, to)) throw new HttpError(403, "You can't assign that role");
  if (target.role.key === "SUPER_ADMIN" && to !== "SUPER_ADMIN") await assertNotLastSuperAdmin(userId);
  if (target.isSeeded && to !== "CUSTOMER") throw new HttpError(422, "Seeded example accounts stay customers");
  const role = await db.role.findUniqueOrThrow({ where: { key: to } });
  await db.user.update({ where: { id: userId }, data: { roleId: role.id } });
  await db.session.deleteMany({ where: { userId, scope: "admin" } });
}

export async function setUserStatus(actor: SessionUser, userId: string, status: "ACTIVE" | "SUSPENDED") {
  if (!can(actor.role, "users.manage")) throw new HttpError(403, "Missing permission: users.manage");
  if (userId === actor.id && status === "SUSPENDED") throw new HttpError(422, "You can't suspend yourself");
  const target = await db.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!target) throw new HttpError(404, "User not found");
  if (target.role.key === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can suspend a Super Admin");
  if (status === "SUSPENDED") await assertNotLastSuperAdmin(userId);
  await db.user.update({ where: { id: userId }, data: { status } });
  if (status === "SUSPENDED") await db.session.deleteMany({ where: { userId } });
}

export async function adjustXp(actor: SessionUser, userId: string, delta: number, reason: string) {
  if (!can(actor.role, "users.manage")) throw new HttpError(403, "Missing permission: users.manage");
  const u = await db.user.findUnique({ where: { id: userId }, select: { xp: true } });
  if (!u) throw new HttpError(404, "User not found");
  const applied = Math.max(-u.xp, delta);
  await db.$transaction([
    db.xPEvent.create({ data: { userId, kind: "admin_adjust", ref: `${Date.now()}:${reason}`.slice(0, 120), amount: applied } }),
    db.user.update({ where: { id: userId }, data: { xp: { increment: applied } } }),
  ]);
  return applied;
}

export async function setAchievement(actor: SessionUser, userId: string, achievementKey: string, grant: boolean) {
  if (!can(actor.role, "users.manage")) throw new HttpError(403, "Missing permission: users.manage");
  const a = await db.achievement.findUnique({ where: { key: achievementKey } });
  if (!a) throw new HttpError(404, "Achievement not found");
  if (grant) {
    await db.userAchievement.upsert({ where: { userId_achievementId: { userId, achievementId: a.id } }, create: { userId, achievementId: a.id }, update: {} });
  } else {
    await db.userAchievement.deleteMany({ where: { userId, achievementId: a.id } });
  }
}
