import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { SkeletonText } from "@/client/components/SkeletonText";
import type { PricedPlayer } from "@/client/pages/cap/AvailableCard";
import { formatMoney } from "@/client/utilities/format";

type TargetsCardProps = {
  /** `null` while they load */
  targets: (PricedPlayer & { isNeeded: boolean })[] | null;
};

/** The best few players who fit. */
export function TargetsCard({ targets }: TargetsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Who to go after</CardTitle>
        <CardDescription>
          Players who fit, by ESPN rank, open spots and bye weeks
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-3">
        {targets?.map((player) => (
          <Button
            key={player.id}
            variant="outline"
            className="h-auto flex-col items-start gap-0 p-3 text-start whitespace-normal"
            onClick={player.add}
          >
            <span>{player.name}</span>
            <span className="text-xs font-normal text-muted-foreground">
              {player.position} · Rank {player.rank}
              {player.price !== null &&
                ` · ${player.isAuctioned ? "from " : ""}${formatMoney(player.price)}`}
              {player.isNeeded && " · Needed"}
            </span>
          </Button>
        )) ??
          Array.from({ length: 3 }, (_, index) => (
            <Button
              key={index}
              inert
              variant="outline"
              className="h-auto flex-col items-start gap-0 p-3 text-start whitespace-normal"
            >
              <SkeletonText>Player Name</SkeletonText>
              <SkeletonText className="text-xs font-normal">
                WR · Rank 10 · $10.00
              </SkeletonText>
            </Button>
          ))}
      </CardContent>
    </Card>
  );
}
