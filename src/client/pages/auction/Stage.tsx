import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { PlayerPhoto } from "@/client/components/PlayerPhoto";
import { cn } from "@/client/components/shadcn/lib/utils";
import { Badge } from "@/client/components/shadcn/ui/badge";
import { useAuction } from "@/client/context/auction";
import { formatMoney } from "@/client/utilities/format";
import { getNflTeam } from "@/shared/nfl";
import type { Candidate } from "@/shared/season";

/** The player being auctioned, and the price. */
export function Stage({ player }: { player: Candidate }) {
  const { auction, freeAgents, myTeamId, getTeam } = useAuction();
  const holdsRights = myTeamId === player.rightsTeamId;
  const nflTeam = getNflTeam(player.nflTeam);
  const signing = auction.signings[player.id];
  const highBid = auction.bids.at(-1);
  // Bidding is over, but the final offer and the match are still to come
  const isSold =
    highBid && (auction.phase === "finalBid" || auction.phase === "matching");
  const price = signing?.salary ?? highBid?.amount ?? player.salary;
  const leaderId = signing ? signing.teamId : highBid?.teamId;
  // What was here when the page opened appears in place; only changes animate
  const content = `${player.id}-${price}-${leaderId}`;
  const [openedWith] = useState(content);
  const [hasChanged, setHasChanged] = useState(false);
  if (!hasChanged && content !== openedWith) setHasChanged(true);

  const pickedBy = Object.entries(auction.entries)
    .filter(([, picks]) => picks.includes(player.id))
    .map(([teamId]) => getTeam(teamId)?.name ?? teamId);

  const facts = [
    ["Last season", player.rank ? `${player.position}${player.rank}` : "–"],
    ["Points per game", player.average?.toFixed(1) ?? "–"],
    ["Age", player.age ?? "–"],
    ["Opened at", formatMoney(player.salary)],
  ];

  const status = {
    ready: "Up next",
    bidding: "Bidding is open",
    finalBid: "Final offer",
    matching: highBid ? "Match or let go" : "Sign or let go",
    done: signing?.teamId ? "Signed" : "Unsigned",
  }[auction.phase];

  return (
    <section
      aria-label={player.name}
      className="relative isolate overflow-hidden rounded-lg border bg-card"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={player.id}
          className="absolute inset-0 -z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(90% 120% at 78% 60%, ${nflTeam.color}, transparent 72%)`,
            }}
          />
          {nflTeam.logo && (
            <img
              src={nflTeam.logo}
              alt=""
              className="absolute -end-12 -top-8 size-96 opacity-15"
            />
          )}
          <motion.div
            className="absolute end-0 bottom-0 h-3/5 w-3/4 sm:h-[92%] sm:w-3/5"
            initial={{ x: 220, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 120, damping: 17 }}
          >
            <PlayerPhoto
              player={player}
              className="size-full object-contain object-bottom-right"
            />
          </motion.div>
          <div className="absolute inset-0 bg-linear-to-t from-card/85 via-transparent sm:bg-linear-to-r sm:from-card/90 sm:via-card/35" />
        </motion.div>
      </AnimatePresence>

      <div className="flex min-h-80 flex-col justify-between gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={auction.phase === "bidding" ? "success" : "secondary"}
          >
            {status}
          </Badge>
          <Badge variant="outline">
            {auction.playerIndex + 1} of {freeAgents.length}
          </Badge>
        </div>

        <motion.div
          key={player.id}
          initial={hasChanged && { x: -80, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="max-w-lg"
        >
          <p className="font-display text-xl text-navy-100">
            {player.position} · {nflTeam.name}
          </p>
          <h2 className="font-display text-4xl leading-none font-bold text-balance text-white sm:text-5xl">
            {player.name}
          </h2>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-navy-200">{label}</dt>
                <dd className="font-display text-xl text-white tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-navy-100">
            <div
              className={cn(
                "rounded-lg border border-highlight bg-card/85 px-4 py-2",
                { "border-primary": holdsRights },
              )}
            >
              <p
                className={cn("text-xs font-medium text-highlight", {
                  "text-primary": holdsRights,
                })}
              >
                {holdsRights ? "You hold the rights" : "Holds the rights"}
              </p>
              <p className="font-display text-2xl leading-tight text-white">
                {getTeam(player.rightsTeamId)?.name}
              </p>
            </div>
            {pickedBy.length > 0 && (
              <span>Picked by {pickedBy.join(" & ")}</span>
            )}
          </div>
        </motion.div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div className="overflow-hidden" aria-live="polite">
            <motion.span
              key={price}
              initial={hasChanged && { y: 46, opacity: 0, scale: 1.15 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 20 }}
              className="block origin-bottom-left font-display text-5xl leading-tight font-bold text-white tabular-nums sm:text-6xl"
            >
              {formatMoney(price)}
            </motion.span>
          </div>
          <motion.div
            key={leaderId ?? "nobody"}
            initial={hasChanged && { x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="mb-2 flex items-center gap-3"
          >
            {leaderId ? (
              <span>
                <span className="block font-display text-2xl text-white">
                  {getTeam(leaderId)?.name}
                </span>
                <span className="text-sm text-success-300">
                  {signing
                    ? `${signing.kept ? "Keeps the player" : "Signed"}, ${signing.years} years`
                    : highBid?.years
                      ? `Offers ${highBid.years} years`
                      : "High bid"}
                </span>
              </span>
            ) : (
              <span className="text-lg text-navy-100">
                {signing ? "Heads to the draft" : "No bids yet"}
              </span>
            )}
          </motion.div>
        </div>
      </div>

      <AnimatePresence>
        {auction.call > 0 && (
          <motion.div
            key={auction.call}
            initial={{ y: -80 }}
            animate={{ y: 0 }}
            exit={{ y: -80 }}
            role="status"
            className="absolute inset-x-0 top-0 bg-highlight py-2 text-center font-display text-3xl font-bold text-highlight-foreground"
          >
            {auction.call === 1 ? "Going once…" : "Going twice…"}
          </motion.div>
        )}
        {isSold && (
          // Fades out after a moment, as it covers the status
          <motion.div
            key="sold"
            initial={{ y: -80, opacity: 1 }}
            animate={{ y: 0, opacity: [1, 1, 0] }}
            exit={{ y: -80 }}
            transition={{ opacity: { duration: 4, times: [0, 0.85, 1] } }}
            role="status"
            className="pointer-events-none absolute inset-x-0 top-0 bg-success py-2 text-center font-display text-3xl font-bold text-success-foreground"
          >
            Sold!
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
