import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { motion } from "motion/react";

import { OrderList } from "@/client/components/OrderList";
import { PageHeader } from "@/client/components/PageHeader";
import { RevealControls } from "@/client/components/RevealControls";
import { Button } from "@/client/components/shadcn/ui/button";
import { useAuction } from "@/client/context/auction";
import { useNow } from "@/client/hooks/useNow";
import { RevealVideo } from "@/client/reveal/RevealVideo";
import { getRevealLength } from "@/client/reveal/timeline";
import { useAnnouncements } from "@/client/reveal/useAnnouncements";
import { useRevealData } from "@/client/reveal/useRevealData";

/** The second stage: the order is drawn and shown to everyone at once. */
export function RevealPage() {
  const { auction, isCommissioner } = useAuction();

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-section p-page py-8">
      {isCommissioner && <RevealControls />}
      {auction.revealAt === null ? (
        <Waiting />
      ) : (
        // Starting it again starts the player over
        <Reveal key={auction.revealAt} revealAt={auction.revealAt} />
      )}
    </main>
  );
}

function Waiting() {
  return (
    <section className="flex flex-col items-center gap-8 py-16 text-center">
      <motion.p
        className="font-display text-6xl font-bold text-navy-50 sm:text-8xl"
        animate={{ opacity: [0.55, 1, 0.55] }}
        transition={{ duration: 3, repeat: Infinity }}
      >
        THE PICKS ARE IN
      </motion.p>
      <p className="text-lg text-muted-foreground">
        The reveal plays here for everyone when the commissioner starts it.
      </p>
    </section>
  );
}

/** For someone who comes after it played, so the order isn't given away */
function Missed({ onWatch, onSkip }: Record<"onWatch" | "onSkip", () => void>) {
  // Loaded now, so it plays from the first frame
  const { isPending } = useRevealData();

  return (
    <section className="flex flex-col items-center gap-8 py-16 text-center">
      <p className="font-display text-6xl font-bold text-navy-50 sm:text-8xl">
        THE ORDER IS SET
      </p>
      <p className="text-lg text-muted-foreground">
        The reveal has already played. Watch it from the start, or go straight
        to the order.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" disabled={isPending} onClick={onWatch}>
          <Play />
          Watch the reveal
        </Button>
        <Button size="lg" variant="secondary" onClick={onSkip}>
          Skip to the order
        </Button>
      </div>
    </section>
  );
}

/** Which reveal this browser has seen, by when it started */
const SEEN_KEY = "revealSeen";

function Reveal({ revealAt }: { revealAt: number }) {
  const { freeAgents, clockOffset } = useAuction();
  // Loaded during the countdown, so the voice is there from the first player
  useAnnouncements();
  // Set by watching again, which only this person sees
  const [replayAt, setReplayAt] = useState<number | null>(null);
  const liveAt = revealAt - clockOffset;
  const startsAt = replayAt ?? liveAt;
  const length = getRevealLength(freeAgents.length);
  const now = useNow(startsAt + length);
  const isOver = now >= startsAt + length;
  // Whether the order can be shown without giving it away
  const [knowsOrder, setKnowsOrder] = useState(
    () =>
      Date.now() < liveAt + length ||
      localStorage.getItem(SEEN_KEY) === String(revealAt),
  );
  const isOrderShown = now >= liveAt + length && (knowsOrder || isOver);
  const isMissed = !knowsOrder && replayAt === null;

  useEffect(() => {
    if (isOrderShown && !isMissed) {
      localStorage.setItem(SEEN_KEY, String(revealAt));
    }
  }, [isOrderShown, isMissed, revealAt]);

  if (isMissed) {
    return (
      <Missed
        onWatch={() => setReplayAt(Date.now())}
        onSkip={() => setKnowsOrder(true)}
      />
    );
  }

  // Only before the live one: `now` can be behind when watching again
  if (replayAt === null && now < startsAt) {
    return (
      <section
        className="flex aspect-video items-center justify-center rounded-lg border bg-card"
        aria-live="polite"
      >
        <motion.span
          key={Math.ceil((startsAt - now) / 1000)}
          initial={{ scale: 2.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="font-display text-9xl font-bold text-highlight"
        >
          {Math.ceil((startsAt - now) / 1000)}
        </motion.span>
      </section>
    );
  }

  return (
    <>
      <RevealVideo
        startsAt={startsAt}
        isOver={isOver}
        onReplay={() => {
          setKnowsOrder(true);
          setReplayAt(Date.now());
        }}
      />
      {isOrderShown && (
        <section className="flex flex-col gap-4">
          <PageHeader title="The order" />
          <OrderList />
        </section>
      )}
    </>
  );
}
