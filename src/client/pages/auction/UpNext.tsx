import { PlayerRow } from "@/client/components/PlayerRow";
import { useAuction } from "@/client/context/auction";
import { formatMoney } from "@/client/utilities/format";

/** The next players: two, or three where there is room. */
export function UpNext() {
  const { auction, freeAgents, getTeam } = useAuction();
  const next = freeAgents
    .slice(auction.playerIndex + 1)
    .filter(({ id }) => !auction.signings[id])
    .slice(0, 3);
  if (!next.length) return null;

  return (
    <section aria-labelledby="up-next" className="@container">
      <h2 id="up-next" className="mb-2 font-display text-xl text-navy-50">
        Coming up
      </h2>
      <ol className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-3">
        {next.map((player) => (
          <li
            key={player.id}
            className="min-w-0 rounded-lg border bg-card nth-3:hidden @3xl:nth-3:block"
          >
            <PlayerRow
              player={player}
              details={`Rights: ${getTeam(player.rightsTeamId)?.name}`}
            >
              <span className="pe-2 font-display text-lg tabular-nums">
                {formatMoney(player.salary)}
              </span>
            </PlayerRow>
          </li>
        ))}
      </ol>
    </section>
  );
}
