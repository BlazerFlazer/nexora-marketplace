"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Wand2, Truck, Zap, Store, CreditCard, Wallet, Banknote, ShieldAlert, Check } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-context";
import { api, ApiError, cartKey, useCart } from "@/hooks/use-shop";
import { CustomerSchema } from "@/lib/validation";
import { Totals } from "@/components/shop/cart-parts";
import { StickLoader } from "@/stickmen/scenes";
import { bus } from "@/store/bus";
import { useMainAction, useTg } from "./telegram-provider";
import { cn } from "@/lib/utils";

type Customer = { name: string; email: string; phone: string; addressLine: string; city: string; country: string; postalCode: string };
type Delivery = "STANDARD" | "EXPRESS" | "PICKUP";
type Pay = "DEMO_CARD" | "DEMO_WALLET" | "DEMO_CASH";

const FIELDS: [keyof Customer, string, string][] = [
  ["name", "Name", "name"],
  ["email", "Email (fictional is fine)", "email"],
  ["phone", "Phone (fictional)", "tel"],
  ["addressLine", "Address", "street-address"],
  ["city", "City", "address-level2"],
  ["country", "Country", "country-name"],
  ["postalCode", "Postal code", "postal-code"],
];

/** Mobile demo checkout. Native MainButton places the order; closing confirmation guards the form. */
export function TgCheckout({ prefill }: { prefill: Customer }) {
  const { money } = useApp();
  const { haptic, setClosingConfirmation } = useTg();
  const router = useRouter();
  const qc = useQueryClient();
  const [c, setC] = useState<Customer>(prefill);
  const [errors, setErrors] = useState<Partial<Record<keyof Customer, string>>>({});
  const [delivery, setDelivery] = useState<Delivery>("STANDARD");
  const [pay, setPay] = useState<Pay>("DEMO_WALLET");
  const [placing, setPlacing] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const cart = useCart(delivery);

  useEffect(() => {
    setClosingConfirmation(true);
    return () => setClosingConfirmation(false);
  }, [setClosingConfirmation]);

  const generate = () => {
    haptic("light");
    const n = c.name || "Nova Demo";
    const slug = n.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "") || "nova.demo";
    setC({ name: n, email: c.email || `${slug}@example.com`, phone: "+998 00 123 45 67", addressLine: "7 Demo Avenue, apt 3", city: "Tashkent", country: "Uzbekistan", postalCode: "100000" });
    setErrors({});
  };

  const place = async () => {
    const v = CustomerSchema.safeParse(c);
    if (!v.success) {
      const e: typeof errors = {};
      for (const i of v.error.issues) e[i.path[0] as keyof Customer] ??= i.message;
      setErrors(e);
      haptic("error");
      toast.error("Please complete the highlighted fields");
      return;
    }
    setPlacing(true);
    haptic("medium");
    try {
      const res = await api<{ id: string; number: string }>("/api/checkout", { method: "POST", json: { idempotencyKey, customer: v.data, delivery, payment: { method: pay, holder: pay === "DEMO_CARD" ? v.data.name : undefined } } });
      haptic("success");
      setClosingConfirmation(false);
      qc.invalidateQueries({ queryKey: cartKey });
      bus.emit("checkout:success", { orderNumber: res.number });
      router.replace(`/tg/orders/${res.id}?placed=1`);
    } catch (e) {
      haptic("error");
      toast.error(e instanceof ApiError ? e.message : "Checkout failed");
      setPlacing(false);
    }
  };

  const total = cart.data?.quote.total;
  const empty = cart.data && cart.data.items.length === 0;
  useMainAction(cart.data && !empty ? { text: `Place demo order · ${money(total ?? 0)}`, onClick: () => void place(), loading: placing } : null, [cart.data, empty, total, placing, c, delivery, pay]);

  if (cart.isLoading) return <StickLoader className="py-24" />;
  if (empty)
    return (
      <div className="py-16 text-center">
        <p className="font-display text-xl font-semibold">Your cart is empty</p>
        <button onClick={() => router.push("/tg/catalog")} className="mt-4 h-11 rounded-2xl bg-ink px-5 font-bold text-bg">Browse catalog</button>
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="px-1 font-display text-[26px] font-bold tracking-[-0.04em]">Demo checkout</h1>
        <p className="mt-2 flex items-start gap-2 rounded-2xl border border-warn/40 bg-warn/10 p-3 text-[12.5px]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" /> DEMONSTRATION MODE — no real payments or deliveries. Use fictional details; nothing is charged.
        </p>
      </div>

      <section className="rounded-[22px] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[17px] font-semibold">1 · Customer</h2>
          <button onClick={generate} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[12px] font-semibold"><Wand2 className="h-3.5 w-3.5" /> Demo data</button>
        </div>
        <div className="space-y-2.5">
          {FIELDS.map(([k, label, ac]) => (
            <label key={k} className="block">
              <span className="mb-1 block text-[12px] font-semibold text-ink-2">{label}</span>
              <input
                value={c[k]}
                onChange={(e) => setC({ ...c, [k]: e.target.value })}
                autoComplete={`section-demo ${ac}`}
                inputMode={k === "phone" ? "tel" : k === "email" ? "email" : undefined}
                aria-invalid={!!errors[k]}
                className="h-11 w-full rounded-xl border border-line bg-bg px-3 text-[15px] outline-none focus:border-violet aria-[invalid=true]:border-danger"
              />
              {errors[k] && <span role="alert" className="mt-0.5 block text-[11.5px] text-danger">{errors[k]}</span>}
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-4">
        <h2 className="mb-3 font-display text-[17px] font-semibold">2 · Delivery (simulated)</h2>
        <div className="space-y-2" role="radiogroup" aria-label="Delivery">
          <Option on={delivery === "STANDARD"} onClick={() => { haptic("select"); setDelivery("STANDARD"); }} icon={<Truck className="h-4 w-4" />} title="Standard" sub="3–6 days · free over $100" />
          <Option on={delivery === "EXPRESS"} onClick={() => { haptic("select"); setDelivery("EXPRESS"); }} icon={<Zap className="h-4 w-4" />} title="Express" sub={`1–2 days · ${money(14.99)}`} />
          <Option on={delivery === "PICKUP"} onClick={() => { haptic("select"); setDelivery("PICKUP"); }} icon={<Store className="h-4 w-4" />} title="Pickup point" sub="Same/next day · free" />
        </div>
      </section>

      <section className="rounded-[22px] border border-line bg-surface p-4">
        <h2 className="mb-3 font-display text-[17px] font-semibold">3 · Payment (simulated)</h2>
        <div className="space-y-2" role="radiogroup" aria-label="Payment">
          <Option on={pay === "DEMO_WALLET"} onClick={() => { haptic("select"); setPay("DEMO_WALLET"); }} icon={<Wallet className="h-4 w-4" />} title="Demo digital wallet" sub="One-tap simulated approval" />
          <Option on={pay === "DEMO_CARD"} onClick={() => { haptic("select"); setPay("DEMO_CARD"); }} icon={<CreditCard className="h-4 w-4" />} title="Demo card •••• 0000" sub="Fictional — no card number is ever asked" />
          <Option on={pay === "DEMO_CASH"} onClick={() => { haptic("select"); setPay("DEMO_CASH"); }} icon={<Banknote className="h-4 w-4" />} title="Demo cash on delivery" sub="Nothing will be collected" />
        </div>
      </section>

      {cart.data && (
        <section className="rounded-[22px] border border-line bg-surface p-4">
          <h2 className="mb-3 font-display text-[17px] font-semibold">4 · Review</h2>
          <ul className="mb-3 space-y-1.5 text-[13px]">
            {cart.data.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3"><span className="truncate">{i.title} × {i.quantity}</span><span className="shrink-0 tabular-nums">{money(i.lineTotal)}</span></li>
            ))}
          </ul>
          <Totals cart={cart.data} showShippingHint={false} />
        </section>
      )}
    </div>
  );
}

function Option({ on, onClick, icon, title, sub }: { on: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <button role="radio" aria-checked={on} onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-2xl border p-3 text-left", on ? "border-violet bg-violet/10" : "border-line")}>
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", on ? "bg-violet text-white" : "bg-surface-2")}>{icon}</span>
      <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold">{title}</span><span className="block text-[12px] text-ink-2">{sub}</span></span>
      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border-2", on ? "border-violet bg-violet" : "border-line-strong")}>{on && <Check className="h-3 w-3 text-white" strokeWidth={3} />}</span>
    </button>
  );
}
