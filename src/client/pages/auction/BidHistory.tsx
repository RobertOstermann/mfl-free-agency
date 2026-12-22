import { AnimatePresence, motion } from "motion/react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { useAuction } from "@/client/context/auction";
import { formatMoney, formatTime } from "@/client/utilities/format";
import type { Candidate } from "@/shared/season";

export function BidHistory({ player }: { player: Candidate }) {
  const { auction, getTeam } = useAuction();
  const bids = auction.bids.map((bid, index) => ({ ...bid, index })).reverse();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bids</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex max-h-72 flex-col gap-1 overflow-y-auto xl:max-h-none">
          <AnimatePresence initial={false}>
            {bids.map((bid) => (
              <motion.li
                key={bid.index}
                layout
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3 rounded-md bg-surface-raised p-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {getTeam(bid.teamId)?.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {bid.years
                      ? `Final offer, ${bid.years} years`
                      : formatTime(bid.at)}
                  </span>
                </span>
                <span className="font-display text-xl tabular-nums">
                  {formatMoney(bid.amount)}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
          <li className="flex justify-between p-2 text-sm text-muted-foreground">
            <span>Opens at last season&apos;s salary</span>
            <span className="tabular-nums">{formatMoney(player.salary)}</span>
          </li>
        </ol>
      </CardContent>
    </Card>
  );
}
