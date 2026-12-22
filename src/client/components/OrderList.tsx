import { Check } from "lucide-react";

import { PlayerRow } from "@/client/components/PlayerRow";
import { cn } from "@/client/components/shadcn/lib/utils";
import { useAuction } from "@/client/context/auction";
import { formatMoney } from "@/client/utilities/format";

type OrderListProps = {
  className?: string;
  /** Only show the players this team has the rights to */
  rightsTeamId?: string;
};

/** Every free agent in order, with where they signed. */
export function OrderList({ className, rightsTeamId }: OrderListProps) {
  const { auction, freeAgents } = useAuction();

  return (
    <ol className={cn("grid gap-2 md:grid-cols-2", className)}>
      {freeAgents.map((player, index) => {
        if (rightsTeamId && player.rightsTeamId !== rightsTeamId) return null;
        const signing = auction.signings[player.id];
        const isCurrent =
          auction.stage === "auction" && index === auction.playerIndex;
        // Null when nobody signed the player
        const teamId = signing ? signing.teamId : player.rightsTeamId;

        return (
          <li
            key={player.id}
            aria-current={isCurrent}
            className={cn("rounded-lg border bg-card", {
              "border-primary": isCurrent,
              "bg-surface-inset": signing,
            })}
          >
            <PlayerRow
              player={player}
              teamId={teamId}
              before={
                <span className="w-8 text-center font-display text-2xl text-highlight tabular-nums">
                  {index + 1}
                </span>
              }
            >
              <span className="text-end text-sm">
                <span className="block font-display text-lg text-navy-50 tabular-nums">
                  {formatMoney(signing?.salary ?? player.salary)}
                </span>
                {signing && (
                  <span
                    className={cn(
                      "flex items-center justify-end gap-1 text-muted-foreground",
                      { "text-success": signing.teamId },
                    )}
                  >
                    {signing.teamId && <Check className="size-3" />}
                    {signing.teamId
                      ? `${signing.kept ? "Kept" : "Signed"}, ${signing.years} years`
                      : "Unsigned"}
                  </span>
                )}
              </span>
            </PlayerRow>
          </li>
        );
      })}
    </ol>
  );
}
