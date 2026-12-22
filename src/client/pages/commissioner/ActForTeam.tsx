import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { Input } from "@/client/components/shadcn/ui/input";
import { TeamSelect } from "@/client/components/TeamSelect";
import { useAuction } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";
import { BID_STEP, CONTRACT_YEARS } from "@/shared/league";

/** Bids and decides for a team that isn't there. */
export function ActForTeam() {
  const { auction, freeAgents, season, getTeam } = useAuction();
  const actFor = useMutation(trpc.commissioner.actFor.mutationOptions());
  const [bidderId, setBidderId] = useState(season.franchises[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const player = freeAgents[auction.playerIndex];
  const highBid = auction.bids.at(-1);
  if (!player) return null;
  const { phase } = auction;
  const { isPending } = actFor;
  const holderId = player.rightsTeamId;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Act for a team</CardTitle>
        <CardDescription>
          {player.name}, for a team that can&apos;t do it themselves
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2">
        {phase === "bidding" && (
          <>
            <TeamSelect
              label="Bidding team"
              value={bidderId}
              onChange={setBidderId}
            />
            <Input
              type="number"
              step={BID_STEP}
              aria-label="Bid"
              placeholder="Bid"
              className="w-28"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <Button
              disabled={isPending || !amount}
              onClick={() =>
                actFor.mutate(
                  { type: "bid", teamId: bidderId, amount: Number(amount) },
                  { onSuccess: () => setAmount("") },
                )
              }
            >
              Bid
            </Button>
          </>
        )}
        {phase === "finalBid" && highBid && (
          <>
            <span>{getTeam(highBid.teamId)?.name} offers</span>
            <Input
              type="number"
              step={BID_STEP}
              aria-label="Final offer"
              placeholder={highBid.amount.toFixed(2)}
              className="w-28"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            {CONTRACT_YEARS.map((years) => (
              <Button
                key={years}
                variant="secondary"
                disabled={isPending}
                onClick={() =>
                  actFor.mutate(
                    {
                      type: "finalBid",
                      teamId: highBid.teamId,
                      amount: amount ? Number(amount) : highBid.amount,
                      years,
                    },
                    { onSuccess: () => setAmount("") },
                  )
                }
              >
                For {years} years
              </Button>
            ))}
          </>
        )}
        {phase === "matching" && (
          <>
            <span>{getTeam(holderId)?.name}</span>
            {CONTRACT_YEARS.filter(
              (years) => years >= (highBid?.years ?? 2),
            ).map((years) => (
              <Button
                key={years}
                variant="secondary"
                disabled={isPending}
                onClick={() =>
                  actFor.mutate({ type: "match", teamId: holderId, years })
                }
              >
                Keeps for {years} years
              </Button>
            ))}
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                actFor.mutate({ type: "decline", teamId: holderId })
              }
            >
              Lets go
            </Button>
          </>
        )}
        {(phase === "ready" || phase === "done") && (
          <p className="text-muted-foreground">
            Nothing to do until bidding is open.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
