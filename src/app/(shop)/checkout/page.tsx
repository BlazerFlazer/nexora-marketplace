import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { getUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getI18n } from "@/lib/prefs.server";
import { track } from "@/server/analytics";

export const metadata: Metadata = { title: "Demo checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getUser();
  const { t } = await getI18n();
  await track({ type: "checkout_start", userId: user?.id });
  const addr = user ? await db.demoAddress.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }) : null;
  const saved = addr && user ? { name: addr.fullName, email: user.email, phone: addr.phone, addressLine: addr.line, city: addr.city, country: addr.country, postalCode: addr.postalCode } : null;
  return (
    <div className="mx-auto max-w-[1280px] px-4 pt-10 sm:px-6">
      <p className="kicker mb-3">{t("demo.short")}</p>
      <h1 className="mb-10 font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-none tracking-[-0.045em]">{t("checkout.title")}</h1>
      <CheckoutFlow saved={saved} />
    </div>
  );
}
