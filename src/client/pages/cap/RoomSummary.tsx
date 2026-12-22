import { Check } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { SkeletonText } from "@/client/components/SkeletonText";
import { formatMoney } from "@/client/utilities/format";
import type { CapSummary } from "@/shared/cap";
import { getMaxBidWithStarters, REQUIRED_POSITIONS } from "@/shared/cap";
import { ROSTER_SIZE, roundMoney } from "@/shared/league";
import { POSITIONS } from "@/shared/season";

type RoomSummaryProps = {
  /** `null` while it loads */
  cap: CapSummary | null;
  players: { position: string }[];
};

/** What a team has room for: money, spots, and the most for each position. */
export function RoomSummary({ cap, players }: RoomSummaryProps) {
  const totals = [
    [
      "Room",
      cap && formatMoney(cap.room),
      cap && `${formatMoney(cap.spent)} spent`,
    ],
    ["Open spots", cap && String(cap.openSpots), `of ${ROSTER_SIZE}`],
    [
      "Per open spot",
      cap &&
        (cap.openSpots
          ? formatMoney(roundMoney(cap.room / cap.openSpots))
          : "–"),
      "on average",
    ],
    [
      "Most for one player",
      cap && formatMoney(cap.maxBid),
      "and still fill the roster",
    ],
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {totals.map(([label, value, detail]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd>
              <span
                className={cn(
                  "block font-display text-2xl text-navy-50 tabular-nums",
                  {
                    "text-destructive": label === "Room" && cap && cap.room < 0,
                  },
                )}
              >
                {value ?? <SkeletonText>$10.00</SkeletonText>}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {detail ?? <SkeletonText>$10.00 spent</SkeletonText>}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="positions" className="flex flex-col gap-2">
        <h3 id="positions" className="text-sm font-medium text-navy-50">
          Room by position{" "}
          <span className="font-normal text-muted-foreground">
            and the most to pay while still filling every starting spot
          </span>
        </h3>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {POSITIONS.map((position) => {
            const have = players.filter(
              (player) => player.position === position,
            ).length;
            const needed =
              REQUIRED_POSITIONS.find((item) => item.position === position)
                ?.count ?? 0;
            const isMissing = cap !== null && have < needed;

            return (
              <li
                key={position}
                className={cn("rounded-lg border bg-surface-inset p-2", {
                  "border-highlight": isMissing,
                })}
              >
                <span className="flex items-center justify-between text-sm">
                  <span className="font-medium text-navy-50">{position}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                    {cap ? (
                      needed ? (
                        `${have} of ${needed}`
                      ) : (
                        have
                      )
                    ) : (
                      <SkeletonText>0 of 1</SkeletonText>
                    )}
                    {cap && needed > 0 && !isMissing && (
                      <Check aria-hidden className="size-3 text-success" />
                    )}
                  </span>
                </span>
                <span className="block font-display text-lg text-navy-50 tabular-nums">
                  {cap ? (
                    formatMoney(getMaxBidWithStarters(cap, position))
                  ) : (
                    <SkeletonText>$10.00</SkeletonText>
                  )}
                </span>
                <span
                  className={cn("text-xs text-muted-foreground", {
                    "text-highlight": isMissing,
                  })}
                >
                  {cap ? (
                    isMissing ? (
                      `Needs ${needed - have}`
                    ) : needed ? (
                      "Covered"
                    ) : (
                      "Optional"
                    )
                  ) : (
                    <SkeletonText>Needs 1</SkeletonText>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
