import type { ReactNode, SyntheticEvent } from "react";
import { useState } from "react";
import { Hand, LogIn } from "lucide-react";

import { Button } from "@/client/components/shadcn/ui/button";
import { Card, CardContent } from "@/client/components/shadcn/ui/card";
import { Input } from "@/client/components/shadcn/ui/input";
import { Label } from "@/client/components/shadcn/ui/label";
import { SignInDialog } from "@/client/components/SignInDialog";
import { useAuction } from "@/client/context/auction";
import { useTeamAction } from "@/client/hooks/useTeamAction";
import { formatMoney } from "@/client/utilities/format";
import { getMinimumBid } from "@/shared/auction/engine";
import type { ContractYears } from "@/shared/league";
import { BID_STEP, CONTRACT_YEARS, getExpiryYear } from "@/shared/league";
import type { Candidate } from "@/shared/season";

/** Bids offered as buttons, in dollars above the lowest one allowed */
const RAISES = [0, 0.5, 1.5, 4.5];

/** What the signed-in team can do right now. */
export function ActionPanel({ player }: { player: Candidate }) {
  const { auction, myTeamId, isSignedIn, getTeam } = useAuction();
  const { phase } = auction;
  const highBid = auction.bids.at(-1);
  const holder = getTeam(player.rightsTeamId)?.name;
  const leader = highBid && getTeam(highBid.teamId)?.name;

  let content: ReactNode;
  if (!isSignedIn && phase !== "done") {
    content = (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p>You&apos;re watching. Sign in to bid.</p>
        <SignInDialog size="lg" />
      </div>
    );
  } else if (phase === "ready") {
    content = <p>Bidding opens when the commissioner is ready.</p>;
  } else if (phase === "bidding") {
    if (myTeamId === player.rightsTeamId) {
      content = (
        <p>
          <strong className="text-navy-50">You hold the rights.</strong> You
          don&apos;t bid: once bidding closes, you can match the winning offer.
        </p>
      );
    } else if (myTeamId) content = <BidControls player={player} />;
    else content = <p>Bidding is open.</p>;
  } else if (phase === "finalBid") {
    content =
      highBid && myTeamId === highBid.teamId ? (
        <FinalBidForm highBid={highBid.amount} holder={holder} />
      ) : (
        <p>{leader} won the bidding and is making a final offer.</p>
      );
  } else if (phase === "matching") {
    content =
      myTeamId === player.rightsTeamId ? (
        <MatchForm player={player} leader={leader} />
      ) : (
        <p>
          {holder} is deciding whether to keep {player.name}.
        </p>
      );
  } else {
    content = <p>That&apos;s settled. The next player is coming up.</p>;
  }

  return (
    <Card>
      <CardContent className="text-muted-foreground">{content}</CardContent>
    </Card>
  );
}

function BidControls({ player }: { player: Candidate }) {
  const { auction, myTeamId, rosters } = useAuction();
  const { act, isPending } = useTeamAction();
  const [custom, setCustom] = useState("");
  const highBid = auction.bids.at(-1);
  const price = highBid?.amount ?? player.salary;
  const cap = rosters.find(({ franchise }) => franchise.id === myTeamId)?.cap;

  if (highBid?.teamId === myTeamId) {
    return (
      <p className="font-display text-2xl text-success">
        You have the high bid at {formatMoney(price)}
      </p>
    );
  }
  if (myTeamId && auction.optedOut.includes(myTeamId)) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p>You&apos;re out on {player.name}.</p>
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() => act({ type: "optIn" })}
        >
          <LogIn />
          Get back in
        </Button>
      </div>
    );
  }

  const bid = (amount: number) =>
    act({ type: "bid", amount }, () => setCustom(""));
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const amount = Number(custom);
    if (amount > 0) bid(amount);
  };
  const minimumBid = getMinimumBid(auction, player);
  const amounts = RAISES.map((raise) => minimumBid + raise);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {amounts.map((amount) => (
          <Button
            key={amount}
            size="xl"
            className="sm:flex-1"
            disabled={isPending}
            onClick={() => bid(amount)}
          >
            {formatMoney(amount)}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <form onSubmit={submit} className="flex items-end gap-2">
          <div>
            <Label htmlFor="custom-bid">Another amount</Label>
            <Input
              id="custom-bid"
              type="number"
              inputMode="decimal"
              step={BID_STEP}
              min={minimumBid}
              className="w-32 tabular-nums"
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            disabled={isPending || !custom}
          >
            Bid
          </Button>
        </form>
        <Button
          variant="ghost"
          disabled={isPending}
          onClick={() => act({ type: "optOut" })}
        >
          <Hand />
          I&apos;m out
        </Button>
        {cap && price >= cap.maxBid && (
          <p className="ms-auto text-sm text-warning">Over your budget</p>
        )}
      </div>
    </div>
  );
}

type YearsPickerProps = {
  value: ContractYears;
  minimum?: number;
  onChange: (years: ContractYears) => void;
};

function YearsPicker({ value, minimum = 2, onChange }: YearsPickerProps) {
  const { season } = useAuction();

  return (
    <div role="group" aria-label="Contract length" className="flex gap-2">
      {CONTRACT_YEARS.map((years) => (
        <Button
          key={years}
          variant="chip"
          className="h-auto flex-col gap-0 py-1.5"
          aria-pressed={years === value}
          disabled={years < minimum}
          onClick={() => onChange(years)}
        >
          {years} years
          <span className="text-xs font-normal">
            to {getExpiryYear(season.year, years)}
          </span>
        </Button>
      ))}
    </div>
  );
}

function FinalBidForm({
  highBid,
  holder,
}: {
  highBid: number;
  holder?: string;
}) {
  const { act, isPending } = useTeamAction();
  const [amount, setAmount] = useState(highBid.toFixed(2));
  const [years, setYears] = useState<ContractYears>(2);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    act({ type: "finalBid", amount: Number(amount), years });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p>
        <strong className="text-navy-50">You won the bidding.</strong> Set your
        final offer. {holder} has to match the amount, for at least as many
        years.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <Label htmlFor="final-bid">Per season</Label>
          <Input
            id="final-bid"
            type="number"
            inputMode="decimal"
            step={BID_STEP}
            min={highBid}
            required
            className="h-12 w-36 font-display text-xl tabular-nums md:text-xl"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <YearsPicker value={years} onChange={setYears} />
        <Button type="submit" size="xl" disabled={isPending}>
          Make the offer
        </Button>
      </div>
    </form>
  );
}

function MatchForm({ player, leader }: { player: Candidate; leader?: string }) {
  const { auction } = useAuction();
  const { act, isPending } = useTeamAction();
  const highBid = auction.bids.at(-1);
  const minimum = (highBid?.years ?? 2) as ContractYears;
  const [years, setYears] = useState<ContractYears>(minimum);
  const price = formatMoney(highBid?.amount ?? player.salary);

  return (
    <div className="flex flex-col gap-4">
      <p>
        <strong className="text-navy-50">Your call.</strong>{" "}
        {highBid
          ? `${leader} offers ${price} for ${highBid.years} years. Match it, or let ${player.name} go.`
          : `Nobody bid. Sign ${player.name} at ${price}, or let them go to the draft.`}
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <YearsPicker value={years} minimum={minimum} onChange={setYears} />
        <Button
          size="xl"
          disabled={isPending}
          onClick={() => act({ type: "match", years })}
        >
          Keep at {price}
        </Button>
        <Button
          size="xl"
          variant="destructive"
          disabled={isPending}
          onClick={() => act({ type: "decline" })}
        >
          Let go
        </Button>
      </div>
    </div>
  );
}
