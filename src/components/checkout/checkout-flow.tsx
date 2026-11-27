"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, CreditCard, Wallet, Banknote, Wand2, Truck, Zap, Store, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/app-context";
import { api, ApiError, cartKey, useCart } from "@/hooks/use-shop";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, inputCls } from "@/components/ui/bits";
import { CustomerSchema } from "@/lib/validation";
import { EmptyBoxScene, StickLoader } from "@/stickmen/scenes";
import { SafeImage } from "@/components/shop/safe-image";
import { Totals } from "@/components/shop/cart-parts";
import { cn } from "@/lib/utils";
import type { DictKey } from "@/lib/i18n/dictionaries";

type Delivery = "STANDARD" | "EXPRESS" | "PICKUP";
type Pay = "DEMO_CARD" | "DEMO_WALLET" | "DEMO_CASH";
type Customer = { name: string; email: string; phone: string; addressLine: string; city: string; country: string; postalCode: string };

const FIRST = ["Nova", "Kai", "Aria", "Leo", "Mira", "Timur", "Zara", "Ilya", "Lola", "Odil"];
const LAST = ["Demo", "Example", "Sample", "Placeholder", "Testerova", "Fictional"];
const CITIES = [["Tashkent", "Uzbekistan", "100000"], ["Samarkand", "Uzbekistan", "140100"], ["Almaty", "Kazakhstan", "050000"], ["Berlin", "Germany", "10115"]];

function demoCustomer(): Customer {
  const r = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
  const f = r(FIRST), l = r(LAST);
  const [city, country, postalCode] = r(CITIES);
  return {
    name: `${f} ${l}`,
    email: `${f.toLowerCase()}.${l.toLowerCase()}@example.com`,
    phone: `+998 00 ${100 + Math.floor(Math.random() * 899)} ${10 + Math.floor(Math.random() * 89)} ${10 + Math.floor(Math.random() * 89)}`,
    addressLine: `${1 + Math.floor(Math.random() * 99)} Demo Avenue, apt ${1 + Math.floor(Math.random() * 40)}`,
    city: city!,
    country: country!,
    postalCode: postalCode!,
  };
}

const STEPS: DictKey[] = ["checkout.customer", "checkout.delivery", "checkout.payment", "checkout.review"];

export function CheckoutFlow({ saved }: { saved: Customer | null }) {
  const { t, money, user, prefs } = useApp();
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [customer, setCustomer] = useState<Customer>(saved ?? { name: "", email: user?.email ?? "", phone: "", addressLine: "", city: "", country: "", postalCode: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Customer, string>>>({});
  const [delivery, setDelivery] = useState<Delivery>("STANDARD");
  const [pay, setPay] = useState<Pay>("DEMO_CARD");
  const [holder, setHolder] = useState("");
  const [placeState, setPlaceState] = useState<ButtonState>("idle");
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [startedAt] = useState(() => Date.now());
  const cart = useCart(delivery);

  const dates = useMemo(() => {
    const d = (n: number) => new Date(startedAt + n * 86_400_000).toLocaleDateString(prefs.locale === "ru" ? "ru-RU" : prefs.locale === "uz" ? "uz-UZ" : "en-US", { weekday: "short", month: "short", day: "numeric" });
    return { STANDARD: `${d(3)} – ${d(6)}`, EXPRESS: `${d(1)} – ${d(2)}`, PICKUP: `${d(0)} – ${d(1)}` };
  }, [prefs.locale, startedAt]);

  const validateCustomer = () => {
    const r = CustomerSchema.safeParse(customer);
    if (r.success) {
      setErrors({});
      return true;
    }
    const e: typeof errors = {};
    for (const i of r.error.issues) e[i.path[0] as keyof Customer] ??= i.message;
    setErrors(e);
    return false;
  };

  const next = () => {
    if (step === 0 && !validateCustomer()) return;
    setStep((s) => Math.min(s + 1, 3));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const place = async () => {
    setPlaceState("loading");
    try {
      const res = await api<{ id: string; number: string; duplicate: boolean }>("/api/checkout", {
        method: "POST",
        json: { idempotencyKey, customer, delivery, payment: { method: pay, holder: holder || undefined } },
      });
      setPlaceState("success");
      qc.invalidateQueries({ queryKey: cartKey });
      setTimeout(() => router.push(`/checkout/success?order=${res.id}`), 650);
    } catch (e) {
      setPlaceState("error");
      toast.error(e instanceof ApiError ? e.message : t("common.error"));
      setTimeout(() => setPlaceState("idle"), 1600);
    }
  };

  if (cart.isLoading) return <StickLoader className="py-40" label={t("common.loading")} />;
  if (!cart.data || cart.data.items.length === 0) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <EmptyBoxScene />
        <p className="mt-3 font-display text-3xl font-semibold">{t("cart.empty")}</p>
        <Button className="mt-6" href="/marketplace">{t("cart.continue")}</Button>
      </div>
    );
  }

  const set = (k: keyof Customer) => (e: React.ChangeEvent<HTMLInputElement>) => setCustomer((c) => ({ ...c, [k]: e.target.value }));

  return (
    <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
      <div>
        <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="Checkout progress">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                onClick={() => i < step && setStep(i)}
                disabled={i > step}
                aria-current={i === step ? "step" : undefined}
                className="group w-full text-left"
              >
                <div className="h-1 overflow-hidden rounded-full bg-surface-2">
                  <motion.div className="h-full bg-mint" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.5 }} />
                </div>
                <p className={cn("mt-2 flex items-center gap-1.5 text-[12px] font-semibold", i <= step ? "text-ink" : "text-ink-2")}>
                  {i < step ? <Check className="h-3.5 w-3.5 text-mint" /> : <span className="font-mono">0{i + 1}</span>}
                  <span className="hidden sm:inline">{t(s)}</span>
                </p>
              </button>
            </li>
          ))}
        </ol>

        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-warn/30 bg-warn/10 p-4 text-[13px]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
          <p>{t("checkout.noRealData")}</p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3 }}>
            {step === 0 && (
              <section aria-labelledby="h-customer">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 id="h-customer" className="font-display text-2xl font-semibold">{t("checkout.customer")}</h2>
                  <Button variant="quiet" size="sm" icon={<Wand2 className="h-4 w-4" />} onClick={() => { setCustomer(demoCustomer()); setErrors({}); }}>
                    {t("checkout.generate")}
                  </Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      ["name", t("auth.name"), "text", "name"],
                      ["email", t("auth.email"), "email", "email"],
                      ["phone", "Phone (fictional)", "tel", "tel"],
                      ["addressLine", "Address", "text", "street-address"],
                      ["city", "City", "text", "address-level2"],
                      ["country", "Country", "text", "country-name"],
                      ["postalCode", "Postal code", "text", "postal-code"],
                    ] as const
                  ).map(([k, label, type, ac]) => (
                    <div key={k} className={k === "addressLine" ? "sm:col-span-2" : ""}>
                      <Field id={`c-${k}`} label={label} error={errors[k]}>
                        <input id={`c-${k}`} type={type} autoComplete={`section-demo ${ac}`} value={customer[k]} onChange={set(k)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `c-${k}-err` : undefined} className={inputCls} />
                      </Field>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {step === 1 && (
              <section aria-labelledby="h-delivery">
                <h2 id="h-delivery" className="mb-5 font-display text-2xl font-semibold">{t("checkout.delivery")}</h2>
                <div className="grid gap-3" role="radiogroup" aria-labelledby="h-delivery">
                  {(
                    [
                      ["STANDARD", t("checkout.standard"), Truck, Number(cart.data.quote.subtotal) >= 100 ? "Free" : money(4.99)],
                      ["EXPRESS", t("checkout.express"), Zap, money(14.99)],
                      ["PICKUP", t("checkout.pickup"), Store, "Free"],
                    ] as const
                  ).map(([v, label, Icon, price]) => (
                    <Choice key={v} selected={delivery === v} onSelect={() => setDelivery(v)} icon={<Icon className="h-5 w-5" />} title={label} sub={`Estimated ${dates[v]} (simulated)`} aside={price} />
                  ))}
                </div>
              </section>
            )}

            {step === 2 && (
              <section aria-labelledby="h-pay">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 id="h-pay" className="font-display text-2xl font-semibold">{t("checkout.payment")}</h2>
                  <Button variant="quiet" size="sm" icon={<Wand2 className="h-4 w-4" />} onClick={() => { setPay("DEMO_CARD"); setHolder(customer.name || "Nova Demo"); }}>
                    {t("checkout.autofill")}
                  </Button>
                </div>
                <div className="grid gap-3" role="radiogroup" aria-labelledby="h-pay">
                  <Choice selected={pay === "DEMO_CARD"} onSelect={() => setPay("DEMO_CARD")} icon={<CreditCard className="h-5 w-5" />} title={t("checkout.card")} sub="A fictional card. No number, expiry or CVV is ever requested." />
                  <Choice selected={pay === "DEMO_WALLET"} onSelect={() => setPay("DEMO_WALLET")} icon={<Wallet className="h-5 w-5" />} title={t("checkout.wallet")} sub="Simulated one-tap approval." />
                  <Choice selected={pay === "DEMO_CASH"} onSelect={() => setPay("DEMO_CASH")} icon={<Banknote className="h-5 w-5" />} title={t("checkout.cash")} sub="Nothing will be collected — there is no delivery." />
                </div>
                {pay === "DEMO_CARD" && (
                  <div className="mt-6 grid items-center gap-6 sm:grid-cols-[300px_1fr]">
                    <div className="relative aspect-[1.586] overflow-hidden rounded-[22px] bg-ink p-5 text-bg shadow-[var(--shadow)]" aria-label="Demo card preview">
                      <div className="absolute -right-10 -top-16 h-40 w-40 rounded-full bg-violet/60 blur-2xl" aria-hidden />
                      <p className="relative font-display text-lg font-bold">NEXORA <span className="text-[10px] font-mono tracking-widest opacity-70">DEMO</span></p>
                      <p className="relative mt-7 font-mono text-lg tracking-[0.2em]">•••• •••• •••• 0000</p>
                      <div className="relative mt-4 flex justify-between font-mono text-[11px] uppercase">
                        <span>{holder || "Card holder"}</span>
                        <span>NOT A REAL CARD</span>
                      </div>
                    </div>
                    <Field id="holder" label="Name on demo card (optional)" hint="This is the only payment field. It's printed on your demo receipt.">
                      <input id="holder" value={holder} onChange={(e) => setHolder(e.target.value.slice(0, 60))} className={inputCls} autoComplete="off" />
                    </Field>
                  </div>
                )}
              </section>
            )}

            {step === 3 && (
              <section aria-labelledby="h-review">
                <h2 id="h-review" className="mb-5 font-display text-2xl font-semibold">{t("checkout.review")}</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Summary title={t("checkout.customer")} onEdit={() => setStep(0)}>
                    {customer.name}<br />{customer.email}<br />{customer.addressLine}, {customer.city}
                  </Summary>
                  <Summary title={t("checkout.delivery")} onEdit={() => setStep(1)}>
                    {t(delivery === "STANDARD" ? "checkout.standard" : delivery === "EXPRESS" ? "checkout.express" : "checkout.pickup")}<br />{dates[delivery]}
                  </Summary>
                  <Summary title={t("checkout.payment")} onEdit={() => setStep(2)}>
                    {t(pay === "DEMO_CARD" ? "checkout.card" : pay === "DEMO_WALLET" ? "checkout.wallet" : "checkout.cash")}
                    {holder && <><br />{holder}</>}
                  </Summary>
                </div>
                <ul className="mt-6 divide-y divide-line rounded-3xl border border-line px-4">
                  {cart.data.items.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 py-3">
                      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-2"><SafeImage src={i.thumbnail} alt="" fill sizes="56px" className="object-contain p-1" /></span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{i.title}</span>
                      <span className="text-[13px] text-ink-2">× {i.quantity}</span>
                      <span className="w-24 text-right font-semibold tabular-nums">{money(i.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-8 flex items-center justify-between gap-3" data-stickman-stage>
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)} icon={<ArrowLeft className="h-4 w-4" />}>
            {t("checkout.back")}
          </Button>
          {step < 3 ? (
            <Button onClick={next} size="lg" icon={<ArrowRight className="h-4 w-4" />}>{t("checkout.next")}</Button>
          ) : (
            <Button onClick={place} size="lg" variant="mint" stickman="checkout" state={placeState} icon={<Sparkles className="h-4 w-4" />} data-testid="place-order">
              {t("checkout.place")} · {money(cart.data.quote.total)}
            </Button>
          )}
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-[28px] border border-line bg-surface p-6">
          <p className="kicker mb-4">{cart.data.quote.itemCount} items</p>
          <Totals cart={cart.data} showShippingHint={false} />
        </div>
      </aside>
    </div>
  );
}

function Choice({ selected, onSelect, icon, title, sub, aside }: { selected: boolean; onSelect: () => void; icon: React.ReactNode; title: string; sub: string; aside?: string }) {
  return (
    <button
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn("flex items-center gap-4 rounded-3xl border p-4 text-left transition", selected ? "border-violet bg-violet/10" : "border-line hover:border-line-strong")}
    >
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", selected ? "bg-violet text-white" : "bg-surface-2")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[12.5px] text-ink-2">{sub}</span>
      </span>
      {aside && <span className="font-semibold tabular-nums">{aside}</span>}
      <span className={cn("flex h-5 w-5 items-center justify-center rounded-full border-2", selected ? "border-violet bg-violet" : "border-line-strong")}>{selected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}</span>
    </button>
  );
}

function Summary({ title, children, onEdit }: { title: string; children: React.ReactNode; onEdit: () => void }) {
  return (
    <div className="rounded-3xl border border-line p-4 text-[13.5px]">
      <div className="mb-2 flex items-center justify-between">
        <p className="kicker">{title}</p>
        <button onClick={onEdit} className="text-[12px] font-semibold text-violet hover:underline">Edit</button>
      </div>
      <p className="leading-relaxed">{children}</p>
    </div>
  );
}
