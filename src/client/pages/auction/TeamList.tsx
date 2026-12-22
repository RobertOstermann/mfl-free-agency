import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import { useAuction } from "@/client/context/auction";
import { TeamRoster } from "@/client/pages/auction/TeamRoster";
import { formatMoney } from "@/client/utilities/format";
import { SALARY_CAP } from "@/shared/league";
import type { Candidate, Franchise } from "@/shared/season";

/**
 * The signed-in team and its players, above every other team. Pressing a team
 * shows its players in place of the list.
 */
export function TeamList({ player }: { player: Candidate }) {
  const { rosters, myTeamId } = useAuction();
  const [openTeamId, setOpenTeamId] = useState<string | null>(null);
  const mine = rosters.find(({ franchise }) => franchise.id === myTeamId);
  const others = rosters.filter((roster) => roster !== mine);
  const open = others.find(({ franchise }) => franchise.id === openTeamId);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {mine && (
        <section
          aria-label="Your team"
          className="flex min-h-0 flex-col rounded-lg border border-primary bg-card xl:max-h-1/2 xl:shrink-0"
        >
          <div className="flex items-center gap-2 border-b p-2">
            <TeamSummary
              team={mine.franchise}
              playerCount={mine.players.length}
              capUsed={mine.cap.spent}
              player={player}
            />
          </div>
          <div className="min-h-0 overflow-y-auto">
            <TeamRoster players={mine.players} />
          </div>
        </section>
      )}
      {open ? (
        <section
          aria-label={open.franchise.name}
          className="flex min-h-0 flex-col rounded-lg border bg-card xl:flex-1"
        >
          <div className="flex items-center gap-2 border-b p-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="All teams"
              title="All teams"
              onClick={() => setOpenTeamId(null)}
            >
              <ChevronLeft />
            </Button>
            <TeamSummary
              team={open.franchise}
              playerCount={open.players.length}
              capUsed={open.cap.spent}
              player={player}
            />
          </div>
          <div className="min-h-0 overflow-y-auto">
            <TeamRoster players={open.players} />
          </div>
        </section>
      ) : (
        <section
          aria-labelledby="teams"
          className="flex min-h-0 flex-col rounded-lg border bg-card xl:flex-1"
        >
          <h2
            id="teams"
            className="border-b px-3 py-2 font-display text-xl text-navy-50"
          >
            Teams
          </h2>
          <ul className="min-h-0 overflow-y-auto p-1">
            {others.map(({ franchise, players, cap }) => (
              <li key={franchise.id}>
                <button
                  type="button"
                  onClick={() => setOpenTeamId(franchise.id)}
                  className="flex w-full items-center gap-2 rounded-md p-1.5 text-start transition-colors outline-none hover:bg-surface-raised focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                >
                  <TeamSummary
                    team={franchise}
                    playerCount={players.length}
                    capUsed={cap.spent}
                    player={player}
                  />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type TeamSummaryProps = {
  team: Franchise;
  playerCount: number;
  /** Salaries and cap charges, in dollars */
  capUsed: number;
  /** The player being auctioned */
  player: Candidate;
};

/** A team: here or not, its players and cap used, and in or out. */
function TeamSummary({ team, playerCount, capUsed, player }: TeamSummaryProps) {
  const { auction } = useAuction();
  const isInPlay = auction.phase === "bidding" || auction.phase === "finalBid";
  const isLeader = isInPlay && auction.bids.at(-1)?.teamId === team.id;
  const isOut = isInPlay && auction.optedOut.includes(team.id);
  const isHolder = player.rightsTeamId === team.id;
  const isOnline = auction.online.includes(team.id);
  const status = isHolder
    ? "Rights"
    : isLeader
      ? "High bid"
      : isOut
        ? "Out"
        : null;

  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2 transition-opacity",
        { "opacity-50": isOut },
      )}
    >
      <span
        className={cn("mx-1 size-2 shrink-0 rounded-full bg-navy-500", {
          "bg-success": isOnline,
        })}
      >
        <span className="sr-only">{isOnline ? "Online" : "Offline"}</span>
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-medium text-navy-50">
          {team.name}
        </span>
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {playerCount} {playerCount === 1 ? "player" : "players"}
          {status && (
            <span
              className={cn("text-highlight", {
                "text-success": isLeader && !isHolder,
                "text-muted-foreground": isOut,
              })}
            >
              {" "}
              · {status}
            </span>
          )}
        </span>
      </span>
      <span className="shrink-0 pe-1 text-end text-sm tabular-nums">
        <span className="block font-medium text-navy-50">
          {formatMoney(capUsed)}
        </span>
        <span className="block text-xs text-muted-foreground">
          {`of $${SALARY_CAP} cap`}
        </span>
      </span>
    </span>
  );
}
