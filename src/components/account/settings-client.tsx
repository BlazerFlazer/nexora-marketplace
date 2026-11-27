"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Plus, Wand2 } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import { api, announceXp, ApiError } from "@/hooks/use-shop";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, inputCls } from "@/components/ui/bits";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/dictionaries";
import { CURRENCIES } from "@/lib/i18n/currency";
import type { XpAward } from "@/server/xp";
import { cn } from "@/lib/utils";

interface Addr { id: string; label: string; fullName: string; phone: string; line: string; city: string; country: string; postalCode: string; isDefault: boolean }

export function SettingsClient({ name: initialName, addresses }: { name: string; addresses: Addr[] }) {
  const { t, prefs, setPrefs } = useApp();
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [nameState, setNameState] = useState<ButtonState>("idle");
  const [adding, setAdding] = useState(false);
  const [addr, setAddr] = useState({ label: "Home", fullName: "", phone: "", line: "", city: "", country: "", postalCode: "", isDefault: true });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwState, setPwState] = useState<ButtonState>("idle");
  const [pwErr, setPwErr] = useState<string | null>(null);

  const saveName = async () => {
    setNameState("loading");
    try {
      const r = await api<{ xp: XpAward | null }>("/api/account/profile", { method: "PATCH", json: { name } });
      announceXp(r.xp);
      setNameState("success");
      router.refresh();
    } catch (e) {
      setNameState("error");
      toast.error((e as Error).message);
    }
    setTimeout(() => setNameState("idle"), 1400);
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await api<{ xp: XpAward | null }>("/api/account/addresses", { method: "POST", json: addr });
      announceXp(r.xp);
      toast.success("Demo address saved");
      setAdding(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Check the fields and try again");
    }
  };

  const removeAddress = async (id: string) => {
    await api(`/api/account/addresses?id=${id}`, { method: "DELETE" });
    router.refresh();
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(null);
    setPwState("loading");
    try {
      await api("/api/account/password", { method: "POST", json: pw });
      setPwState("success");
      setPw({ current: "", next: "" });
      toast.success("Password updated");
    } catch (err) {
      setPwState("error");
      setPwErr(err instanceof ApiError ? err.message : "Could not update password");
    }
    setTimeout(() => setPwState("idle"), 1400);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Profile">
        <Field id="pname" label={t("auth.name")}>
          <input id="pname" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </Field>
        <Button className="mt-4" size="sm" state={nameState} onClick={saveName} disabled={name.trim().length < 2}>{t("common.save")}</Button>
      </Card>

      <Card title="Appearance & motion">
        <Seg label={t("settings.theme")} value={prefs.theme} options={[["dark", t("settings.dark")], ["light", t("settings.light")]]} onChange={(v) => setPrefs({ theme: v as "dark" | "light" })} />
        <Seg label={t("settings.language")} value={prefs.locale} options={LOCALES.map((l) => [l, LOCALE_LABELS[l]])} onChange={(v) => setPrefs({ locale: v as "en" })} />
        <Seg label={t("settings.currency")} value={prefs.currency} options={CURRENCIES.map((c) => [c, c])} onChange={(v) => setPrefs({ currency: v as "USD" })} />
        <Switch label={t("settings.stickmen")} hint="Small animated helpers. They never block clicks." checked={prefs.stickmen} onChange={(v) => setPrefs({ stickmen: v })} />
        <Switch label={t("settings.motion")} hint="Disables smooth scrolling, 3D hero and most animation." checked={prefs.motion === "reduced"} onChange={(v) => setPrefs({ motion: v ? "reduced" : "full" })} />
      </Card>

      <Card title="Saved demo addresses" className="xl:col-span-2">
        {addresses.length === 0 && !adding && <p className="text-[14px] text-ink-2">No addresses yet. Adding one completes your profile (+50 XP).</p>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="relative rounded-3xl border border-line p-4 text-[14px]">
              <p className="font-semibold">{a.label} {a.isDefault && <span className="ml-1 rounded-full bg-mint/15 px-2 py-0.5 text-[10px] font-bold text-mint">DEFAULT</span>}</p>
              <p className="text-ink-2">{a.fullName} · {a.phone}<br />{a.line}, {a.city}, {a.country} {a.postalCode}</p>
              <button onClick={() => removeAddress(a.id)} aria-label={`Delete ${a.label}`} className="absolute right-3 top-3 rounded-full p-2 text-ink-2 hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        {adding ? (
          <form onSubmit={addAddress} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex justify-end sm:col-span-2">
              <Button type="button" size="sm" variant="quiet" icon={<Wand2 className="h-4 w-4" />} onClick={() => setAddr({ label: "Studio", fullName: "Nova Demo", phone: "+998 00 123 45 67", line: "7 Demo Avenue", city: "Tashkent", country: "Uzbekistan", postalCode: "100000", isDefault: true })}>Fill with fictional data</Button>
            </div>
            {(["label", "fullName", "phone", "line", "city", "country", "postalCode"] as const).map((k) => (
              <Field key={k} id={`a-${k}`} label={k === "line" ? "Address" : k === "fullName" ? "Full name" : k === "postalCode" ? "Postal code" : k[0]!.toUpperCase() + k.slice(1)}>
                <input id={`a-${k}`} required value={addr[k]} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} className={inputCls} />
              </Field>
            ))}
            <div className="flex items-end gap-2">
              <Button type="submit">{t("common.save")}</Button>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>{t("common.cancel")}</Button>
            </div>
          </form>
        ) : (
          <Button className="mt-4" size="sm" variant="quiet" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add demo address</Button>
        )}
      </Card>

      <Card title="Password">
        <form onSubmit={changePw} className="space-y-3">
          <Field id="pw-cur" label="Current password"><input id="pw-cur" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={inputCls} /></Field>
          <Field id="pw-new" label="New password" hint="10+ characters with upper, lower case and a number."><input id="pw-new" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={inputCls} /></Field>
          {pwErr && <p role="alert" className="text-[13px] text-danger">{pwErr}</p>}
          <Button type="submit" size="sm" state={pwState} disabled={!pw.current || !pw.next}>Update password</Button>
        </form>
      </Card>
    </div>
  );
}

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-4 rounded-[28px] border border-line p-6", className)}>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: (readonly [string, string])[] | [string, string][]; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-ink-2">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cn("rounded-full px-4 py-2 text-[13px] font-semibold transition", value === v ? "bg-ink text-bg" : "bg-surface hover:bg-surface-2")}>{l}</button>
        ))}
      </div>
    </div>
  );
}

function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-[14px] font-semibold">{label}</p>
        <p className="text-[12px] text-ink-2">{hint}</p>
      </div>
      <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-mint" : "bg-surface-2")}>
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all duration-300", checked ? "left-6" : "left-1")} />
      </button>
    </div>
  );
}
