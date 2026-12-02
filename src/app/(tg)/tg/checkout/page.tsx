import { db } from "@/lib/db";
import { getUser } from "@/lib/auth/session";
import { track } from "@/server/analytics";
import { TgCheckout } from "@/components/tg/checkout";

export const dynamic = "force-dynamic";

export default async function MiniAppCheckout() {
  const user = await getUser();
  await track({ type: "checkout_start", userId: user?.id, meta: { via: "telegram" } });
  const addr = user ? await db.demoAddress.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }) : null;
  const email = user && !user.email.endsWith("@telegram.nexora.local") ? user.email : "";
  return (
    <TgCheckout
      prefill={{
        name: addr?.fullName ?? user?.name ?? "",
        email,
        phone: addr?.phone ?? "",
        addressLine: addr?.line ?? "",
        city: addr?.city ?? "",
        country: addr?.country ?? "",
        postalCode: addr?.postalCode ?? "",
      }}
    />
  );
}
