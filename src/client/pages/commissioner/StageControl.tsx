import { useState } from "react";
import { Clapperboard, Gavel, ListPlus } from "lucide-react";

import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { useAuction } from "@/client/context/auction";
import { useCommissioner } from "@/client/hooks/useCommissioner";

const STAGES = [
  {
    stage: "entry",
    label: "Pick players",
    description: "Teams enter their players",
    icon: ListPlus,
  },
  {
    stage: "reveal",
    label: "Reveal order",
    description: "Picks close and the order is drawn",
    icon: Clapperboard,
  },
  {
    stage: "auction",
    label: "Free agency",
    description: "Players are auctioned in order",
    icon: Gavel,
  },
] as const;

type Stage = (typeof STAGES)[number]["stage"];

/** Moves the whole league from one stage to the next. */
export function StageControl() {
  const { auction, season } = useAuction();
  const { control, undo, isPending } = useCommissioner();
  const [stageToConfirm, setStageToConfirm] = useState<Stage | null>(null);
  const [resetToConfirm, setResetToConfirm] = useState<
    "auction" | "season" | null
  >(null);
  const unlocked = season.franchises.filter(
    ({ id }) => !auction.locked.includes(id),
  );

  const setStage = (stage: Stage) => {
    if (auction.stage === "entry" && stage !== "entry" && unlocked.length) {
      setStageToConfirm(stage);
    } else control({ type: "setStage", stage });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stage</CardTitle>
        <CardDescription>
          Everyone&apos;s screen follows along right away.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-2 sm:grid-cols-3">
          {STAGES.map(({ stage, label, description, icon: Icon }) => (
            <Button
              key={stage}
              variant="chip"
              aria-pressed={auction.stage === stage}
              disabled={isPending}
              className="h-auto flex-col items-start gap-1 p-4 text-start whitespace-normal"
              onClick={() => setStage(stage)}
            >
              <span className="flex items-center gap-2 font-display text-xl">
                <Icon className="size-5" />
                {label}
              </span>
              <span className="text-sm font-normal">{description}</span>
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={isPending || !auction.canUndo}
            onClick={undo}
          >
            Undo the last move
          </Button>
          <Button
            variant="outline"
            disabled={isPending || auction.stage !== "auction"}
            onClick={() => setResetToConfirm("auction")}
          >
            Reset the auction
          </Button>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={() => setResetToConfirm("season")}
          >
            Start over
          </Button>
        </div>
      </CardContent>
      <ConfirmDialog
        isOpen={stageToConfirm !== null}
        onClose={() => setStageToConfirm(null)}
        onConfirm={() => {
          if (stageToConfirm) {
            control({ type: "setStage", stage: stageToConfirm });
          }
        }}
        title="Close picks?"
        description={
          unlocked.length
            ? `Not locked in yet: ${unlocked.map(({ name }) => name).join(", ")}. Any picks they have made still count.`
            : "Every team is locked in now."
        }
        confirmLabel="Close picks"
        cancelLabel="Keep picks open"
        variant="default"
      />
      <ConfirmDialog
        isOpen={resetToConfirm === "auction"}
        onClose={() => setResetToConfirm(null)}
        onConfirm={() => control({ type: "resetAuction" })}
        title="Reset the auction?"
        description="This undoes every signing. The players and their order stay."
        confirmLabel="Reset the auction"
      />
      <ConfirmDialog
        isOpen={resetToConfirm === "season"}
        onClose={() => setResetToConfirm(null)}
        onConfirm={() => control({ type: "resetSeason" })}
        title="Start over?"
        description="This clears every pick, rights change, signing and message."
        confirmLabel="Start over"
      />
    </Card>
  );
}
