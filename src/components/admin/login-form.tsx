"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";
import { api, ApiError } from "@/hooks/use-shop";
import { aInput, aPrimary } from "./ui";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api("/api/admin/auth/login", { method: "POST", json: { email, password } });
      router.push("/admin");
      router.refresh();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="w-full max-w-sm" noValidate>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue text-white"><Lock className="h-5 w-5" /></span>
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.03em]">Control sign-in</h1>
      <p className="mt-1 text-[13px] text-ink-2">Staff accounts only. Sessions expire after 8 hours.</p>
      <div className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-ink-2">Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={aInput} required />
        </label>
        <div>
          <label htmlFor="admin-password" className="mb-1.5 block text-[12px] font-semibold text-ink-2">Password</label>
          <div className="relative">
            <input id="admin-password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${aInput} pr-10`} required />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-2 hover:text-ink">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {err && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{err}</p>}
        <button type="submit" disabled={busy || !email || !password} className={`${aPrimary} h-11 w-full`}>{busy ? "Verifying…" : "Sign in"}</button>
      </div>
    </form>
  );
}
