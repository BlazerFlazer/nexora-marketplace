import Link from "next/link";
import { ArrowUpRight, Bell } from "lucide-react";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/auth/session";
import { getI18n } from "@/lib/prefs.server";
import { levelProgress } from "@/lib/xp";
import { STATUS_LABELS } from "@/server/orders";
import { cardSelect, toCard } from "@/server/catalog";
import { StatusPill } from "@/components/account/status-pill";
import { SpendChart } from "@/components/account/spend-chart";
import { ProductCard } from "@/components/shop/product-card";

export const dynamic = "force-dynamic";

export default async function AccountOverview() {
  const user = await pageUser("/account");
  const { t, money } = await getI18n();
  const [orders, wishCount, achCount, achTotal, notes, recent, items] = await Promise.all([
    db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 4, include: { items: { take: 3, select: { thumbnail: true } } } }),
    db.wishlistItem.count({ where: { wishlist: { userId: user.id } } }),
    db.userAchievement.count({ where: { userId: user.id } }),
    db.achievement.count(),
    db.notification.findMany({ where: { userId: user.id, read: false }, orderBy: { createdAt: "desc" }, take: 3 }),
    db.recentlyViewed.findMany({ where: { userId: user.id }, orderBy: { viewedAt: "desc" }, take: 4, include: { product: { select: cardSelect } } }),
    db.orderItem.findMany({ where: { order: { userId: user.id, status: { not: "CANCELLED" } } }, select: { category: true, lineTotal: true } }),
  ]);
  const orderCount = await db.order.count({ where: { userId: user.id } });
  const spent = items.reduce((s, i) => s + Number(i.lineTotal), 0);
  const byCat = Object.entries(items.reduce<Record<string, number>>((m, i) => ((m[i.category] = (m[i.category] ?? 0) + Number(i.lineTotal)), m), {}))
    .map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.total - a.total);
  const lp = levelProgress(user.xp);

  return (
    <div className="space-y-8">
      <div>
        <p className="kicker mb-2">{t("account.overview")}</p>
        <h1 className="font-display text-4xl font-bold tracking-[-0.04em] sm:text-5xl">Hi, {user.name.split(" ")[0]}.</h1>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Demo orders" value={String(orderCount)} href="/account/orders" />
        <Stat label="Demo total (not charged)" value={money(spent)} />
        <Stat label={t("nav.wishlist")} value={String(wishCount)} href="/account/wishlist" />
        <Stat label={t("account.achievements")} value={`${achCount}/${achTotal}`} href="/account/achievements" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="rounded-[28px] border border-line p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">{t("account.orders")}</h2>
            <Link href="/account/orders" className="text-[13px] font-semibold text-ink-2 hover:text-ink">{t("common.viewAll")}</Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-ink-2">No demo orders yet. <Link href="/marketplace" className="font-semibold text-ink underline underline-offset-4">Start exploring</Link>.</p>
          ) : (
            <ul className="divide-y divide-line">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/account/orders/${o.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                    <div className="flex -space-x-3">
                      {o.items.map((i, k) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={k} src={i.thumbnail} alt="" className="h-10 w-10 rounded-full border-2 border-bg bg-surface-2 object-contain" />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[13px] font-semibold">{o.number}</p>
                      <p className="text-[12px] text-ink-2">{o.createdAt.toLocaleDateString()}</p>
                    </div>
                    <StatusPill status={o.status} label={STATUS_LABELS[o.status]} />
                    <span className="w-24 text-right font-semibold tabular-nums">{money(o.total.toString())}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-[28px] border border-line p-6">
          <h2 className="font-display text-xl font-semibold">NEXORA XP</h2>
          <p className="mt-1 text-[12px] text-ink-2">{t("account.xpNote")}</p>
          <div className="mt-5 flex items-end gap-3">
            <span className="font-display text-6xl font-bold leading-none">{lp.level}</span>
            <span className="pb-1 text-[13px] text-ink-2">{user.xp} XP · {lp.needed - lp.current} to level {lp.level + 1}</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-mint" style={{ width: `${lp.pct}%` }} /></div>
          <div className="mt-6">
            <p className="kicker mb-2 flex items-center gap-1.5"><Bell className="h-3 w-3" /> Unread</p>
            {notes.length === 0 ? <p className="text-[13px] text-ink-2">All caught up.</p> : (
              <ul className="space-y-2">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-2xl bg-surface p-3 text-[13px]"><p className="font-semibold">{n.title}</p><p className="text-ink-2">{n.body}</p></li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-[28px] border border-line p-6">
        <h2 className="font-display text-xl font-semibold">Shopping statistics</h2>
        <p className="text-[12px] text-ink-2">Demo totals by category, excluding cancelled orders.</p>
        {byCat.length ? <SpendChart data={byCat} /> : <p className="mt-4 text-ink-2">Statistics appear after your first demo order.</p>}
      </section>

      {recent.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">{t("product.recent")}</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {recent.map((r) => <ProductCard key={r.id} p={toCard(r.product)} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: string; href?: string }) {
  const inner = (
    <div className="group rounded-[24px] border border-line bg-surface p-5 transition hover:border-line-strong">
      <p className="flex items-center justify-between text-[12px] font-semibold text-ink-2">{label}{href && <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />}</p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}
