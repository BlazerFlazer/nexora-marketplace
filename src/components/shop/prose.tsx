import type { ReactNode } from "react";

export function ProsePage({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-14 sm:px-6">
      <p className="kicker mb-3">{kicker}</p>
      <h1 className="font-display text-[clamp(2.6rem,6vw,4.8rem)] font-bold leading-[0.92] tracking-[-0.045em]">{title}</h1>
      <div className="mt-10 space-y-6 text-[16.5px] leading-relaxed text-ink-2 [&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ink [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}
