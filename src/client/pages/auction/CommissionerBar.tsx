import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Gavel,
  Play,
  RotateCcw,
  Undo2,
} from "lucide-react";

import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { Button } from "@/client/components/shadcn/ui/button";
import { useAuction } from "@/client/context/auction";
import { useCommissioner } from "@/client/hooks/useCommissioner";
import type { Candidate } from "@/shared/season";

/** Runs the auction, for the commissioner. Stays in view at the bottom. */
export function CommissionerBar({ player }: { player: Candidate }) {
  const { auction, freeAgents } = useAuction();
  const { control, undo, isPending } = useCommissioner();
  const { phase, playerIndex, call } = auction;
  // The player's ID, so the question goes away if the auction moves on
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<{ id: string; to: number } | null>(
    null,
  );
  const isUnfinished = phase !== "ready" && phase !== "done";

  /** Go to another player, asking first if this one's bids would be lost */
  const goTo = (index: number) => {
    if (isUnfinished) setLeaving({ id: player.id, to: index });
    else control({ type: "goTo", index });
  };

  return (
    <section
      aria-label="Commissioner"
      className="sticky bottom-4 z-30 mt-4 flex flex-wrap items-center justify-center gap-2 rounded-lg border border-highlight bg-popover p-2 shadow-lg"
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous player"
        disabled={isPending || playerIndex === 0}
        onClick={() => goTo(playerIndex - 1)}
      >
        <ChevronLeft />
      </Button>
      {phase === "ready" && (
        <Button
          size="lg"
          disabled={isPending}
          onClick={() => control({ type: "open" })}
        >
          <Play />
          Open bidding
        </Button>
      )}
      {phase === "bidding" && (
        <>
          <Button
            variant="secondary"
            size="lg"
            disabled={isPending || call >= 1}
            onClick={() => control({ type: "call", count: 1 })}
          >
            Going once
          </Button>
          <Button
            variant="secondary"
            size="lg"
            disabled={isPending || call !== 1}
            onClick={() => control({ type: "call", count: 2 })}
          >
            Going twice
          </Button>
          <Button
            size="lg"
            disabled={isPending}
            onClick={() => control({ type: "sold" })}
          >
            <Gavel />
            Sold
          </Button>
        </>
      )}
      {(phase === "finalBid" || phase === "matching") && (
        <span className="px-2 text-sm text-muted-foreground">
          Waiting for a team. You can answer for them on the Commissioner page.
        </span>
      )}
      <Button
        variant={phase === "done" ? "default" : "ghost"}
        size={phase === "done" ? "lg" : "default"}
        disabled={isPending || playerIndex >= freeAgents.length - 1}
        onClick={() => goTo(playerIndex + 1)}
      >
        Next player
        <ChevronRight />
      </Button>
      <Button
        variant="ghost"
        disabled={isPending || !auction.canUndo}
        onClick={undo}
      >
        <Undo2 />
        Undo
      </Button>
      <Button
        variant="ghost"
        disabled={isPending || phase === "ready"}
        onClick={() => setResettingId(player.id)}
      >
        <RotateCcw />
        Reset player
      </Button>
      <ConfirmDialog
        isOpen={resettingId === player.id && phase !== "ready"}
        onClose={() => setResettingId(null)}
        onConfirm={() => control({ type: "resetPlayer" })}
        title={`Start ${player.name}'s auction over?`}
        description="This clears the bids and any signing, and bidding starts again."
        confirmLabel="Reset player"
      />
      <ConfirmDialog
        isOpen={leaving?.id === player.id && isUnfinished}
        onClose={() => setLeaving(null)}
        onConfirm={() => {
          if (leaving) control({ type: "goTo", index: leaving.to });
        }}
        title={`Leave ${player.name} unfinished?`}
        description="This player's auction isn't over. Moving on clears the bids, and bidding starts again if you come back."
        confirmLabel="Move on"
      />
    </section>
  );
}
