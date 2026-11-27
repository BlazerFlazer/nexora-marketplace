import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/auth/session";
import { PageHead } from "@/components/admin/ui";
import { AchievementEditor } from "@/components/admin/achievement-editor";

export const metadata = { title: "Achievements" };

export default async function AdminAchievements() {
  await pageAdmin("users.manage");
  const list = await db.achievement.findMany({ orderBy: { xp: "asc" }, include: { _count: { select: { users: true } } } });
  return (
    <div>
      <PageHead title="Achievements" sub="Copy, XP reward and visibility are editable. Unlock rules are defined in code. XP is never redeemable for anything of value." />
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((a) => <AchievementEditor key={a.id} a={{ id: a.id, key: a.key, name: a.name, description: a.description, xp: a.xp, hidden: a.hidden, holders: a._count.users }} />)}
      </div>
    </div>
  );
}
