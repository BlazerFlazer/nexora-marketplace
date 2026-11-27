"use client";
import { useEffect } from "react";
import { reportXp } from "@/hooks/use-shop";

/** Reports category exploration for NEXORA XP (members only; the server ignores guests). */
export function CategoryXp({ slug }: { slug: string }) {
  useEffect(() => {
    reportXp("category_explore", slug);
  }, [slug]);
  return null;
}

export function CollectionXp({ slug }: { slug: string }) {
  useEffect(() => {
    const el = document.getElementById(slug);
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        reportXp("collection_discover", slug);
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [slug]);
  return null;
}
