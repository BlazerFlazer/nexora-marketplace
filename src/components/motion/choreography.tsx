"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Trophy, Sparkles } from "lucide-react";
import { bus } from "@/store/bus";
import { useApp } from "@/components/providers/app-context";
import { levelFor } from "@/lib/xp";

interface Flyer { id: number; image?: string; from: DOMRect; to: DOMRect }
interface Unlock { id: number; name: string; xp: number }

/**
 * Global motion layer: the add-to-cart flying product and the animated achievement unlock.
 * Both are driven by the event bus so any component can trigger them.
 */
export function Choreography() {
  const { reducedMotion, user } = useApp();
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [unlocks, setUnlocks] = useState<Unlock[]>([]);
  const [xpGain, setXpGain] = useState<{ id: number; amount: number } | null>(null);

  useEffect(() => {
    const offAdd = bus.on("cart:add", ({ from, image }) => {
      if (reducedMotion || !from) {
        bus.emit("cart:pulse");
        return;
      }
      const target = document.querySelector('[data-stickman-target="cart"]');
      const to = target?.getBoundingClientRect();
      if (!to || to.width === 0) return;
      const id = Date.now() + Math.random();
      setFlyers((f) => [...f, { id, image, from, to }]);
      setTimeout(() => setFlyers((f) => f.filter((x) => x.id !== id)), 900);
    });
    const offXp = bus.on("xp:award", ({ amount, unlocked }) => {
      const id = Date.now();
      setXpGain({ id, amount });
      setTimeout(() => setXpGain((x) => (x?.id === id ? null : x)), 1800);
      unlocked.forEach((u, i) =>
        setTimeout(() => {
          const uid = Date.now() + i;
          setUnlocks((list) => [...list, { id: uid, name: u.name, xp: u.xp }]);
          setTimeout(() => setUnlocks((list) => list.filter((x) => x.id !== uid)), 4200);
        }, 600 + i * 900),
      );
    });
    return () => {
      offAdd();
      offXp();
    };
  }, [reducedMotion]);

  return (
    <>
      {flyers.map((f) => (
        <motion.div
          key={f.id}
          className="pointer-events-none fixed z-[75] overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
          initial={{ left: f.from.left + f.from.width / 2 - 32, top: f.from.top + f.from.height / 2 - 32, width: 64, height: 64, opacity: 1, rotate: 0 }}
          animate={{ left: f.to.left + f.to.width / 2 - 10, top: f.to.top + f.to.height / 2 - 10, width: 20, height: 20, opacity: 0.2, rotate: 18 }}
          transition={{ duration: 0.75, ease: [0.6, -0.15, 0.3, 1] }}
        >
          {f.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.image} alt="" className="h-full w-full object-cover" />
          )}
        </motion.div>
      ))}

      <AnimatePresence>
        {xpGain && (
          <motion.div
            key={xpGain.id}
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            className="pointer-events-none fixed right-4 top-24 z-[85] flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-sm font-bold text-on-accent shadow-lg"
            role="status"
          >
            <Sparkles className="h-4 w-4" /> +{xpGain.amount} XP
            {user && <span className="font-medium opacity-70">· Lv {levelFor(user.xp + xpGain.amount)}</span>}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {unlocks.map((u) => (
          <motion.div
            key={u.id}
            initial={{ opacity: 0, scale: 0.6, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -20 }}
            transition={{ type: "spring", damping: 18, stiffness: 240 }}
            className="fixed left-1/2 top-1/3 z-[90] w-[min(360px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-3xl border border-line-strong bg-bg-2 p-6 text-center shadow-[var(--shadow)]"
            role="alert"
          >
            <motion.div
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet text-white"
              initial={{ rotate: -30 }}
              animate={{ rotate: [-30, 12, 0] }}
              transition={{ duration: 0.8 }}
            >
              <Trophy className="h-8 w-8" />
            </motion.div>
            <p className="kicker">Achievement unlocked</p>
            <p className="mt-1 font-display text-2xl font-semibold">{u.name}</p>
            <p className="mt-1 text-sm text-ink-2">+{u.xp} XP · no monetary value</p>
          </motion.div>
        ))}
      </AnimatePresence>
    </>
  );
}
