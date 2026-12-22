import { EyeOff, Gavel, Play, Shuffle } from "lucide-react";

import { Button } from "@/client/components/shadcn/ui/button";
import { Card, CardContent } from "@/client/components/shadcn/ui/card";
import { useAuction } from "@/client/context/auction";
import { useCommissioner } from "@/client/hooks/useCommissioner";

/** Runs the reveal, for the commissioner. */
export function RevealControls() {
  const { auction } = useAuction();
  const { control, isPending } = useCommissioner();
  const isShown = auction.revealAt !== null;

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-2">
        <Button
          disabled={isPending}
          onClick={() => control({ type: "playReveal" })}
        >
          <Play />
          {isShown ? "Play again for everyone" : "Play for everyone"}
        </Button>
        {isShown ? (
          <Button
            variant="secondary"
            disabled={isPending}
            onClick={() => control({ type: "hideReveal" })}
          >
            <EyeOff />
            Hide the order
          </Button>
        ) : (
          <Button
            variant="secondary"
            disabled={isPending}
            onClick={() => control({ type: "shuffle" })}
          >
            <Shuffle />
            Draw a new order
          </Button>
        )}
        <Button
          className="ms-auto"
          variant={isShown ? "default" : "secondary"}
          disabled={isPending}
          onClick={() => control({ type: "setStage", stage: "auction" })}
        >
          <Gavel />
          Start free agency
        </Button>
      </CardContent>
    </Card>
  );
}
