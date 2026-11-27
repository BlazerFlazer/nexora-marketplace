"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { motion } from "motion/react";
import { useApp } from "@/components/providers/app-context";
import { api, ApiError } from "@/hooks/use-shop";
import { useGuestWishlist } from "@/store/local";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field, inputCls } from "@/components/ui/bits";
import { LoginSchema, RegisterSchema } from "@/lib/validation";

type Mode = "login" | "register";

/** Doorman scene: the door opens as the form becomes valid; he covers his eyes when the password is shown. */
function Doorman({ open, peeking, typing }: { open: number; peeking: boolean; typing: boolean }) {
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full text-ink" aria-hidden>
      <line x1="20" x2="300" y1="280" y2="280" className="stroke-line-strong" strokeWidth="2" />
      <rect x="150" y="90" width="110" height="190" rx="6" className="fill-surface-2 stroke-line-strong" strokeWidth="2" />
      <rect x="160" y="100" width="90" height="180" className="fill-mint/30" />
      <motion.g style={{ transformOrigin: "160px 190px", transformBox: "view-box" as never }} animate={{ skewY: -open * 14, scaleX: 1 - open * 0.75 }} transition={{ type: "spring", damping: 18 }}>
        <rect x="160" y="100" width="90" height="180" className="fill-violet" />
        <circle cx="236" cy="192" r="5" className="fill-mint" />
      </motion.g>
      <g transform="translate(100 280)" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M0 -50 L-10 0 M0 -50 L10 0" />
        <path d="M0 -50 L0 -105" />
        {peeking ? (
          <path d="M0 -98 L-14 -112 L-4 -124 M0 -98 L14 -112 L4 -124" />
        ) : typing ? (
          <path d="M0 -98 L22 -88 L34 -96 M0 -98 L-18 -78" />
        ) : (
          <path d="M0 -98 L-16 -72 M0 -98 L30 -114" />
        )}
      </g>
      <circle cx="100" cy="164" r="15" className="fill-ink" />
      {!peeking && <circle cx={typing ? 108 : 105} cy="161" r="2.5" className="fill-bg" />}
    </svg>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const { t } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const qc = useQueryClient();
  const guestWl = useGuestWishlist();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<ButtonState>("idle");
  const [focus, setFocus] = useState<string | null>(null);

  const schema = mode === "login" ? LoginSchema : RegisterSchema;
  const parsed = schema.safeParse(form);
  const progress = mode === "login" ? (form.email ? 0.4 : 0) + (form.password ? 0.6 : 0) : ((form.name.length > 1 ? 1 : 0) + (form.email.includes("@") ? 1 : 0) + (form.password.length >= 10 ? 1 : 0)) / 3;
  const next = sp.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setState("loading");
    try {
      await api(`/api/auth/${mode}`, { method: "POST", json: form });
      if (guestWl.ids.length) {
        await api("/api/wishlist/merge", { method: "POST", json: { ids: guestWl.ids } }).catch(() => {});
        guestWl.clear();
      }
      setState("success");
      qc.clear();
      toast.success(mode === "login" ? "Welcome back" : "Account created — welcome to NEXORA");
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setState("error");
      setErrors({ form: err instanceof ApiError ? err.message : t("common.error") });
      setTimeout(() => setState("idle"), 1500);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="mx-auto grid min-h-[calc(100dvh-110px)] max-w-[1280px] items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2">
      <div className="relative hidden aspect-square max-h-[560px] rounded-[40px] border border-line bg-bg-2 p-10 lg:block">
        <div className="blueprint absolute inset-0 rounded-[40px] opacity-50" />
        <Doorman open={parsed.success ? 1 : progress * 0.35} peeking={show && focus === "password"} typing={!!focus} />
        <p className="absolute bottom-8 left-10 max-w-xs text-[13px] text-ink-2">
          {show && focus === "password" ? "He's not looking. Promise." : parsed.success ? "Door's open." : "Fill in the form and the door opens."}
        </p>
      </div>
      <div className="mx-auto w-full max-w-md">
        <p className="kicker mb-3">{mode === "login" ? "Welcome back" : "Join the demo"}</p>
        <h1 className="font-display text-5xl font-bold leading-none tracking-[-0.045em]">{mode === "login" ? t("auth.login") : t("auth.register")}</h1>
        <p className="mt-3 text-[14px] text-ink-2">Accounts store demo orders, wishlist and XP. Use any email — nothing is sent to it.</p>
        <form onSubmit={submit} noValidate className="mt-8 space-y-4">
          {mode === "register" && (
            <Field id="name" label={t("auth.name")} error={errors.name}>
              <input id="name" autoComplete="name" value={form.name} onChange={set("name")} onFocus={() => setFocus("name")} onBlur={() => setFocus(null)} aria-invalid={!!errors.name} className={inputCls} />
            </Field>
          )}
          <Field id="email" label={t("auth.email")} error={errors.email}>
            <input id="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} onFocus={() => setFocus("email")} onBlur={() => setFocus(null)} aria-invalid={!!errors.email} className={inputCls} />
          </Field>
          <Field id="password" label={t("auth.password")} error={errors.password} hint={mode === "register" ? "10+ characters with upper, lower case and a number." : undefined}>
            <div className="relative">
              <input
                id="password"
                type={show ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={form.password}
                onChange={set("password")}
                onFocus={() => setFocus("password")}
                onBlur={() => setFocus(null)}
                aria-invalid={!!errors.password}
                className={`${inputCls} pr-12`}
              />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("auth.hide") : t("auth.show")} aria-pressed={show} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          {mode === "register" && form.password && (
            <div className="flex gap-1" aria-hidden>
              {[form.password.length >= 10, /[a-z]/.test(form.password) && /[A-Z]/.test(form.password), /\d/.test(form.password), /[^a-zA-Z0-9]/.test(form.password)].map((ok, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${ok ? "bg-mint" : "bg-surface-2"}`} />
              ))}
            </div>
          )}
          {errors.form && (
            <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-[13px] text-danger">
              {errors.form}
            </p>
          )}
          <Button type="submit" size="lg" state={state} className="w-full" icon={<ArrowRight className="h-4 w-4" />}>
            {mode === "login" ? t("auth.login") : t("auth.register")}
          </Button>
        </form>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[13.5px]">
          <p className="text-ink-2">
            {mode === "login" ? t("auth.noAccount") : t("auth.haveAccount")}{" "}
            <Link href={`${mode === "login" ? "/register" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline underline-offset-4">
              {mode === "login" ? t("auth.register") : t("auth.login")}
            </Link>
          </p>
          <Link href="/marketplace" className="font-semibold text-ink-2 hover:text-ink">{t("auth.guest")} →</Link>
        </div>
      </div>
    </div>
  );
}
