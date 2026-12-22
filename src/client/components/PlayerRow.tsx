import type { ReactNode } from "react";

import { PlayerPhoto } from "@/client/components/PlayerPhoto";
import { cn } from "@/client/components/shadcn/lib/utils";
import { TeamLogo } from "@/client/components/TeamLogo";
import { useAuction } from "@/client/context/auction";
import { getNflTeam } from "@/shared/nfl";
import type { Candidate } from "@/shared/season";

type PlayerRowProps = {
  player: Candidate;
  className?: string;
  /** The league team to name, such as the one with the rights */
  teamId?: string | null;
  /** The second row, in place of the position, NFL team and average */
  details?: ReactNode;
  /** Shown before the photo, such as the player's place in the order */
  before?: ReactNode;
  children?: ReactNode;
};

/** A player in a list, with room for details at the end. */
export function PlayerRow({
  player,
  className,
  teamId,
  details,
  before,
  children,
}: PlayerRowProps) {
  const { getTeam } = useAuction();
  const nflTeam = getNflTeam(player.nflTeam);

  return (
    <div className={cn("flex items-center gap-3 p-2", className)}>
      {before}
      <span
        className="size-11 shrink-0 overflow-hidden rounded-full border"
        style={{ backgroundColor: `${nflTeam.color}55` }}
      >
        <PlayerPhoto player={player} className="size-full" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-navy-50">
          {player.name}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {details ?? (
            <>
              {player.position}
              {player.rank} · {nflTeam.name}
              {player.average !== null && ` · ${player.average.toFixed(1)} avg`}
            </>
          )}
        </span>
        {teamId && (
          <span className="mt-1 flex items-center gap-1.5 text-sm text-navy-50">
            <TeamLogo teamId={teamId} className="size-5 text-[0.625rem]" />
            <span className="truncate" title={getTeam(teamId)?.name}>
              {getTeam(teamId)?.name ?? teamId}
            </span>
          </span>
        )}
      </span>
      {children}
    </div>
  );
}
