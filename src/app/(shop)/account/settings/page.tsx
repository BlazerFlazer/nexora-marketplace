import { db } from "@/lib/db";
import { pageUser } from "@/lib/auth/session";
import { SettingsClient } from "@/components/account/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await pageUser("/account/settings");
  const addresses = await db.demoAddress.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return (
    <div>
      <h1 className="mb-8 font-display text-4xl font-bold tracking-[-0.04em]">Settings</h1>
      <SettingsClient name={user.name} addresses={addresses.map((a) => ({ id: a.id, label: a.label, fullName: a.fullName, phone: a.phone, line: a.line, city: a.city, country: a.country, postalCode: a.postalCode, isDefault: a.isDefault }))} />
    </div>
  );
}
