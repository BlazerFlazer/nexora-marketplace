import { Lock } from "lucide-react";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/auth/session";
import { levelProgress, XP_RULES } from "@/lib/xp";
import { iconFor } from "@/components/ui/icon-map";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AchievementsPage() {
  const user = await pageUser("/account/achievements");
  const [all, mine, events] = await Promise.all([
    db.achievement.findMany({ orderBy: { xp: "asc" } }),
    db.userAchievement.findMany({ where: { userId: user.id } }),
    db.xPEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 12 }),
  ]);
  const owned = new Map(mine.map((m) => [m.achievementId, m.unlockedAt]));
  const lp = levelProgress(user.xp);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker mb-2">NEXORA XP · no monetary value, never redeemable</p>
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em]">Achievements</h1>
        </div>
        <div className="w-full max-w-xs">
          <p className="flex justify-between text-[13px] font-semibold"><span>Level {lp.level}</span><span className="text-ink-2">{user.xp} XP</span></p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-mint" style={{ width: `${lp.pct}%` }} /></div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {all.map((a) => {
          const at = owned.get(a.id);
          const Icon = iconFor(a.icon);
          const secret = a.hidden && !at;
          return (
            <div key={a.id} className={cn("relative overflow-hidden rounded-[26px] border p-5", at ? "border-mint/40 bg-mint/[0.07]" : "border-line")}>
              <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", at ? "bg-violet text-white" : "bg-surface-2 text-ink-2")}>
                {at ? <Icon className="h-6 w-6" /> : <Lock className="h-5 w-5" />}
              </span>
              <p className="mt-4 font-display text-lg font-semibold">{secret ? "Hidden achievement" : a.name}</p>
              <p className="mt-1 text-[13px] text-ink-2">{secret ? "Some stickmen keep secrets. Try poking one." : a.description}</p>
              <p className="mt-3 text-[12px] font-bold text-mint">+{a.xp} XP</p>
              {at && <p className="text-[11px] text-ink-2">Unlocked {at.toLocaleDateString()}</p>}
            </div>
          );
        })}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[28px] border border-line p-6">
          <h2 className="font-display text-xl font-semibold">How to earn XP</h2>
          <ul className="mt-3 space-y-2 text-[14px] text-ink-2">
            <li>Explore a category — +{XP_RULES.category_explore}</li>
            <li>Save a product to your wishlist — +{XP_RULES.wishlist_add}</li>
            <li>Discover a collection — +{XP_RULES.collection_discover}</li>
            <li>Compare products — +{XP_RULES.compare}</li>
            <li>Complete your profile (add a demo address) — +{XP_RULES.profile_complete}</li>
            <li>Find a hidden stickman interaction — +{XP_RULES.stickman_discover}</li>
            <li>First demo order — +150</li>
          </ul>
          <p className="mt-4 text-[12px] text-ink-2">Purchases are never required for achievements beyond “First Demo Order”, and nothing here can be exchanged for money.</p>
        </section>
        <section className="rounded-[28px] border border-line p-6">
          <h2 className="font-display text-xl font-semibold">Recent XP</h2>
          {events.length === 0 ? <p className="mt-3 text-ink-2">Explore a category to earn your first points.</p> : (
            <ul className="mt-3 divide-y divide-line text-[14px]">
              {events.map((e) => (
                <li key={e.id} className="flex justify-between py-2"><span className="text-ink-2">{e.kind.replace(/_/g, " ")} · {e.ref}</span><span className="font-bold text-mint">+{e.amount}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
