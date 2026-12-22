import { useState } from "react";
import { Play } from "lucide-react";

import { Button } from "@/client/components/shadcn/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/client/components/shadcn/ui/dialog";
import { useAuction } from "@/client/context/auction";
import { useNow } from "@/client/hooks/useNow";
import { RevealVideo } from "@/client/reveal/RevealVideo";
import { getRevealLength } from "@/client/reveal/timeline";
import { useRevealData } from "@/client/reveal/useRevealData";

/** Plays the reveal for one person, at any time after it was shown. */
export function RevealDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="secondary">
            <Play />
            Watch the reveal
          </Button>
        }
      />
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>The order reveal</DialogTitle>
        </DialogHeader>
        <LoadedReveal />
      </DialogContent>
    </Dialog>
  );
}

/** Waits for the images, so it plays from the first frame. */
function LoadedReveal() {
  const { isPending } = useRevealData();

  if (isPending) {
    return (
      <p
        role="status"
        className="flex aspect-video items-center justify-center rounded-lg border bg-black text-muted-foreground"
      >
        Loading the reveal…
      </p>
    );
  }

  return <Replay />;
}

function Replay() {
  const { freeAgents } = useAuction();
  const [startsAt, setStartsAt] = useState(() => Date.now());
  const endsAt = startsAt + getRevealLength(freeAgents.length);
  const isOver = useNow(endsAt) >= endsAt;

  return (
    <RevealVideo
      startsAt={startsAt}
      isOver={isOver}
      onReplay={() => setStartsAt(Date.now())}
    />
  );
}
