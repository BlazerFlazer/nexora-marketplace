"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ShieldCheck, Mail, Phone, MapPin } from "lucide-react";
import { useApp } from "@/components/providers/app-context";
import type { Branding, FooterConfig } from "@/lib/config/schema";
import { Button } from "@/components/ui/button";
import { api } from "@/hooks/use-shop";
import { toast } from "sonner";
import { Logo } from "./logo";

export function Footer({ config, branding }: { config: FooterConfig; branding: Branding }) {
  const { t } = useApp();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("loading");
    try {
      await api("/api/newsletter", { method: "POST", json: { email } });
      setState("success");
      toast.success(t("footer.subscribed"));
      setEmail("");
    } catch (err) {
      setState("error");
      toast.error((err as Error).message);
    }
    setTimeout(() => setState("idle"), 1600);
  };

  const cols = [
    { title: "Shop", links: [["/marketplace", t("nav.marketplace")], ["/categories", t("nav.categories")], ["/collections", t("nav.collections")], ["/deals", t("nav.deals")], ["/compare", t("nav.compare")]] },
    { title: "You", links: [["/account", t("nav.account")], ["/account/orders", t("account.orders")], ["/wishlist", t("nav.wishlist")], ["/cart", t("nav.cart")], ["/account/achievements", t("account.achievements")]] },
    { title: branding.name, links: [["/about", t("nav.about")], ["/contact", t("nav.contact")], ["/privacy", t("nav.privacy")], ["/terms", t("nav.terms")]] },
  ];

  return (
    <footer className="relative mt-24 overflow-hidden border-t border-line bg-bg-2 pb-28 lg:pb-10" data-stickman-perch="footer">
      <div className="mx-auto max-w-[1440px] px-4 pt-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div className="max-w-md">
            <Logo />
            <p className="mt-5 text-[15px] leading-relaxed text-ink-2">{config.about}</p>
            <form onSubmit={submit} className="mt-8">
              <label htmlFor="nl-email" className="kicker">
                {t("footer.newsletter")}
              </label>
              <div className="mt-3 flex gap-2 rounded-full border border-line bg-surface p-1.5 focus-within:border-violet">
                <input
                  id="nl-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-ink-2/60"
                />
                <Button size="sm" state={state} icon={<ArrowRight className="h-4 w-4" />}>
                  {t("footer.subscribe")}
                </Button>
              </div>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {cols.map((c) => (
              <div key={c.title}>
                <p className="kicker mb-4">{c.title}</p>
                <ul className="space-y-2.5">
                  {c.links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href!} className="text-[14px] text-ink-2 transition-colors hover:text-ink">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <p className="kicker mb-4">{t("nav.contact")}</p>
              <ul className="space-y-2.5 text-[14px] text-ink-2">
                <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0" /><a href={`mailto:${config.email}`} className="hover:text-ink">{config.email}</a></li>
                <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" />{config.phone}</li>
                <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{config.address}</li>
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {config.socials.map((s) => (
                  <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-3 py-1 text-[12px] font-semibold text-ink-2 hover:border-line-strong hover:text-ink">
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 rounded-3xl border border-mint/25 bg-mint/[0.06] p-5 sm:flex-row sm:items-center">
          <ShieldCheck className="h-6 w-6 shrink-0 text-mint" aria-hidden />
          <p className="text-[13.5px] leading-relaxed text-ink">
            <strong>{t("demo.banner")}</strong>{" "}
            <span className="text-ink-2">
              Product data is sample content from DummyJSON and Fake Store API, not a verified merchant inventory. Prices shown in UZS/EUR use demonstration exchange rates.
            </span>
          </p>
        </div>

        <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
          <p aria-hidden className="select-none font-display text-[clamp(4rem,16vw,13rem)] font-bold leading-[0.8] tracking-[-0.06em] text-surface-2">
            {branding.name}
          </p>
          <p className="text-[12px] text-ink-2">
            © {new Date().getFullYear()} {branding.name}. {branding.slogan}
          </p>
        </div>
      </div>
    </footer>
  );
}
