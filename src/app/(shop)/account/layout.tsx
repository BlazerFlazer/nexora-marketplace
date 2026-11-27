import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/session";
import { AccountNav } from "@/components/account/account-nav";
import { levelProgress } from "@/lib/xp";

export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  const user = await getUser();
  if (!user) redirect("/login?next=/account");
  const lp = levelProgress(user.xp);
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[250px_1fr]">
        <AccountNav name={user.name} email={user.email} level={lp.level} pct={lp.pct} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
