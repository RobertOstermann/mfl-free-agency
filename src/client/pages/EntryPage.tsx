import { useState } from "react";
import { Ban, Check, Lock, LockOpen, Plus, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";

import { PageHeader } from "@/client/components/PageHeader";
import { PlayerPhoto } from "@/client/components/PlayerPhoto";
import { PlayerRow } from "@/client/components/PlayerRow";
import { SearchSelect } from "@/client/components/SearchSelect";
import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import { Card, CardContent } from "@/client/components/shadcn/ui/card";
import { Input } from "@/client/components/shadcn/ui/input";
import { SignInDialog } from "@/client/components/SignInDialog";
import { TeamLogo } from "@/client/components/TeamLogo";
import { ANY_TEAM, TeamSelect } from "@/client/components/TeamSelect";
import { useAuction } from "@/client/context/auction";
import { useTeamAction } from "@/client/hooks/useTeamAction";
import { formatMoney } from "@/client/utilities/format";
import { getPlayer } from "@/shared/auction/engine";
import { ENTRIES_PER_TEAM } from "@/shared/league";
import { getNflTeam, NFL_KEYWORDS, NFL_TEAMS_BY_ID } from "@/shared/nfl";

const POSITIONS = ["All", "QB", "RB", "WR", "TE", "PK", "Def"];
const PAGE_SIZE = 30;
const ANY_NFL_TEAM = "";

const formatPicks = (count: number) =>
  `${count} ${count === 1 ? "pick" : "picks"}`;

/** The first stage: each team picks the players that go into free agency. */
export function EntryPage() {
  const { season, auction, myTeamId, isSignedIn } = useAuction();
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("All");
  const [rightsTeamId, setRightsTeamId] = useState(ANY_TEAM);
  const [nflTeamId, setNflTeamId] = useState(ANY_NFL_TEAM);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const { act, isPending } = useTeamAction();
  const picks = auction.myEntries;
  const isLocked = myTeamId !== null && auction.locked.includes(myTeamId);
  const save = (playerIds: string[]) => act({ type: "enter", playerIds });
  const setLocked = (value: boolean) =>
    act({ type: "lock", isLocked: value }, () => {
      if (!value) return;
      toast.success(
        picks.length
          ? "Your picks are locked in"
          : "You're locked in with no picks",
      );
    });

  const query = search.trim().toLowerCase();
  const players = season.candidates
    .map((player) => getPlayer(season, auction.rights, player.id) ?? player)
    .filter(
      (player) =>
        (position === "All" || player.position === position) &&
        (rightsTeamId === ANY_TEAM || player.rightsTeamId === rightsTeamId) &&
        (nflTeamId === ANY_NFL_TEAM || player.nflTeam === nflTeamId) &&
        player.name.toLowerCase().includes(query),
    );

  return (
    <main className="mx-auto flex max-w-400 flex-col gap-section p-page py-8">
      <PageHeader
        title="Who hits the market?"
        description={`Send up to ${ENTRIES_PER_TEAM} players into free agency, or none at all. Picks stay secret until the order is revealed, and two teams can pick the same player.`}
      />

      {myTeamId ? (
        <section aria-label="Your picks" className="grid gap-4 md:grid-cols-2">
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4 md:col-span-2",
              { "border-success/60": isLocked },
            )}
          >
            <div>
              <p className="font-display text-2xl">
                {isLocked
                  ? picks.length
                    ? `Locked in with ${formatPicks(picks.length)}`
                    : "Locked in with no picks"
                  : picks.length
                    ? `${formatPicks(picks.length)} so far`
                    : "No picks yet"}
              </p>
              <p className="text-sm text-muted-foreground">
                {isLocked
                  ? "You can unlock and change this until picks close."
                  : "Lock in when you're done, even with fewer picks or none. Picks you don't lock in still count when picks close."}
              </p>
            </div>
            <Button
              size="lg"
              variant={isLocked ? "secondary" : "default"}
              disabled={isPending}
              onClick={() => setLocked(!isLocked)}
            >
              {isLocked ? <LockOpen /> : picks.length ? <Lock /> : <Ban />}
              {isLocked
                ? "Unlock"
                : picks.length
                  ? `Lock in ${formatPicks(picks.length)}`
                  : "Make no picks"}
            </Button>
          </div>
          {Array.from({ length: ENTRIES_PER_TEAM }, (_, index) => {
            const player = getPlayer(season, auction.rights, picks[index]);
            if (!player) {
              return (
                <div
                  key={`empty-${index}`}
                  className={cn(
                    "flex h-44 flex-col items-center justify-center gap-1 rounded-lg border-2 font-display text-2xl text-muted-foreground",
                    isLocked ? "bg-card" : "border-dashed",
                  )}
                >
                  {isLocked && <Ban className="size-8" />}
                  {isLocked ? "No pick" : `Pick ${index + 1}`}
                  {!isLocked && (
                    <span className="font-sans text-sm">Optional</span>
                  )}
                </div>
              );
            }
            const nflTeam = getNflTeam(player.nflTeam);

            return (
              <motion.div
                key={player.id}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative flex h-44 overflow-hidden rounded-lg border"
                style={{
                  background: `linear-gradient(110deg, var(--card) 35%, ${nflTeam.color})`,
                }}
              >
                <div className="relative z-10 flex flex-col justify-end p-4">
                  <span className="text-sm text-navy-200">
                    {player.position}
                    {player.rank} · {nflTeam.name}
                  </span>
                  <span className="font-display text-3xl font-bold text-white">
                    {player.name}
                  </span>
                  <span className="text-sm text-navy-200">
                    Opens at {formatMoney(player.salary)}
                  </span>
                </div>
                <PlayerPhoto
                  player={player}
                  className="absolute end-0 bottom-0 h-40 w-56 object-contain object-bottom"
                />
                {!isLocked && (
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute end-2 top-2 z-10"
                    aria-label={`Remove ${player.name}`}
                    disabled={isPending}
                    onClick={() => save(picks.filter((id) => id !== player.id))}
                  >
                    <X />
                  </Button>
                )}
              </motion.div>
            );
          })}
        </section>
      ) : (
        !isSignedIn && (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-lg">
                Sign in with your MFL account to make your team&apos;s picks.
              </p>
              <SignInDialog size="lg" />
            </CardContent>
          </Card>
        )
      )}

      <section
        aria-label="Teams"
        className="grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        {season.franchises.map(({ id, name }) => {
          const isDone = auction.locked.includes(id);

          return (
            <div
              key={id}
              className={cn(
                "flex items-center gap-2 rounded-lg border bg-card p-2",
                { "border-success/60": isDone },
              )}
            >
              <TeamLogo teamId={id} className="size-9" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {name}
                </span>
                <span
                  className={cn(
                    "flex items-center gap-1 text-xs text-muted-foreground",
                    { "text-success": isDone },
                  )}
                >
                  {isDone && <Lock className="size-3" />}
                  {isDone ? "Locked in" : "Not locked in"}
                </span>
              </span>
            </div>
          );
        })}
      </section>

      {/* At least a screen tall, so the page doesn't jump when a filter leaves
          few players */}
      <section
        aria-label="Eligible players"
        className="flex min-h-dvh flex-col gap-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="absolute start-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Find a player"
              placeholder="Find a player"
              className="ps-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <TeamSelect
            isFilter
            label="MFL Team"
            value={rightsTeamId}
            onChange={setRightsTeamId}
          />
          <SearchSelect
            label="NFL Team"
            className="w-44"
            placeholder="NFL Team"
            options={NFL_TEAMS_BY_ID}
            keywords={NFL_KEYWORDS}
            value={nflTeamId}
            onChange={setNflTeamId}
          />
          {POSITIONS.map((option) => (
            <Button
              key={option}
              variant="chip"
              size="sm"
              aria-pressed={position === option}
              onClick={() => setPosition(option)}
            >
              {option}
            </Button>
          ))}
        </div>
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {players.slice(0, limit).map((player) => {
            const isPicked = picks.includes(player.id);

            return (
              <li
                key={player.id}
                className={cn("rounded-lg border bg-card", {
                  "border-success": isPicked,
                })}
              >
                <PlayerRow player={player} teamId={player.rightsTeamId}>
                  <span className="text-end text-sm">
                    <span className="block font-display text-lg text-navy-50">
                      {formatMoney(player.salary)}
                    </span>
                  </span>
                  {myTeamId && (
                    <Button
                      size="icon"
                      variant={isPicked ? "secondary" : "default"}
                      aria-label={
                        isPicked
                          ? `Remove ${player.name}`
                          : `Pick ${player.name}`
                      }
                      disabled={
                        isPending ||
                        isLocked ||
                        (!isPicked && picks.length >= ENTRIES_PER_TEAM)
                      }
                      onClick={() =>
                        save(
                          isPicked
                            ? picks.filter((id) => id !== player.id)
                            : [...picks, player.id],
                        )
                      }
                    >
                      {isPicked ? <Check /> : <Plus />}
                    </Button>
                  )}
                </PlayerRow>
              </li>
            );
          })}
        </ul>
        {!players.length && (
          <p className="py-8 text-center text-muted-foreground">
            No eligible player matches.
          </p>
        )}
        {players.length > limit && (
          <Button
            variant="outline"
            className="self-center"
            onClick={() => setLimit(limit + PAGE_SIZE)}
          >
            Show more
          </Button>
        )}
      </section>
    </main>
  );
}
