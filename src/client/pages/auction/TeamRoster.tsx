import { formatMoney } from "@/client/utilities/format";
import { comparePositions } from "@/client/utilities/positions";
import type { getAuctionRosters } from "@/shared/cap";

type TeamRosterProps = {
  players: ReturnType<typeof getAuctionRosters>[number]["players"];
};

/** A team's current players, by position and then salary. */
export function TeamRoster({ players }: TeamRosterProps) {
  if (!players.length) {
    return <p className="p-3 text-sm text-muted-foreground">No players yet</p>;
  }

  const sorted = players.toSorted(
    (a, b) => comparePositions(a.position, b.position) || b.salary - a.salary,
  );

  return (
    <ul className="px-3 py-1 text-sm">
      {sorted.map((player) => (
        <li key={player.id} className="flex items-baseline gap-2 py-1">
          <span className="w-7 shrink-0 text-xs text-muted-foreground">
            {player.position}
          </span>
          <span
            className="min-w-0 flex-1 truncate text-navy-50"
            title={player.name}
          >
            {player.name}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {formatMoney(player.salary)}
          </span>
        </li>
      ))}
    </ul>
  );
}
