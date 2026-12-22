import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "motion/react";

import { useAuction } from "@/client/context/auction";
import { formatMoney } from "@/client/utilities/format";
import type { Signing } from "@/shared/auction/types";

const LENGTH = 4500;

type Celebration = { name: string; signing: Signing & { teamId: string } };

/** Fills the screen when a player signs. */
export function SoldCelebration() {
  const { auction, freeAgents, getTeam } = useAuction();
  const [shown, setShown] = useState<Celebration | null>(null);
  // What was signed when the page opened isn't news
  const seenRef = useRef(new Set(Object.keys(auction.signings)));

  const { signings } = auction;
  useEffect(() => {
    for (const id of seenRef.current) {
      if (!signings[id]) seenRef.current.delete(id);
    }
    const id = Object.keys(signings).find((key) => !seenRef.current.has(key));
    if (!id) return;
    seenRef.current.add(id);
    const signing = signings[id];
    const player = freeAgents.find((item) => item.id === id);
    if (!signing?.teamId || !player) return;
    setShown({
      name: player.name,
      signing: { ...signing, teamId: signing.teamId },
    });
    for (const [angle, x] of [
      [60, 0],
      [120, 1],
    ] as const) {
      void confetti({
        particleCount: 130,
        angle,
        spread: 70,
        startVelocity: 65,
        origin: { x, y: 0.75 },
        zIndex: 1400,
        disableForReducedMotion: true,
      });
    }
  }, [signings, freeAgents]);

  useEffect(() => {
    if (!shown) return undefined;
    const timer = setTimeout(() => setShown(null), LENGTH);

    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setShown(null)}
          className="fixed inset-0 z-(--z-overlay) flex flex-col items-center justify-center gap-6 bg-black/85 p-page text-center"
        >
          <motion.p
            initial={{ scale: 5, rotate: -30, opacity: 0 }}
            animate={{ scale: 1, rotate: -8, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 17 }}
            className="font-bangers text-8xl text-highlight sm:text-9xl"
          >
            {shown.signing.kept ? "MATCHED!" : "SOLD!"}
          </motion.p>
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="flex flex-col items-center gap-3"
          >
            <p className="font-display text-4xl text-white sm:text-5xl">
              {shown.name}
            </p>
            <p className="font-display text-2xl text-navy-100">
              {getTeam(shown.signing.teamId)?.name} ·{" "}
              {formatMoney(shown.signing.salary)} · {shown.signing.years} years
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
