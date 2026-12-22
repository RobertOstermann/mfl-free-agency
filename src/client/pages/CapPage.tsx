import type { ReactNode } from "react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";

import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { SkeletonText } from "@/client/components/SkeletonText";
import { StatusMessage } from "@/client/components/StatusMessage";
import { useAuction } from "@/client/context/auction";
import type { PricedPlayer } from "@/client/pages/cap/AvailableCard";
import { AvailableCard } from "@/client/pages/cap/AvailableCard";
import { RoomSummary } from "@/client/pages/cap/RoomSummary";
import type { RosterPlayer } from "@/client/pages/cap/RosterTable";
import { RosterTable } from "@/client/pages/cap/RosterTable";
import { TargetsCard } from "@/client/pages/cap/TargetsCard";
import { TeamCard } from "@/client/pages/cap/TeamCard";
import { trpc } from "@/client/router/trpc";
import { formatMoney } from "@/client/utilities/format";
import type { CapSummary } from "@/shared/cap";
import { getAffordability, getCapSummary } from "@/shared/cap";
import { getDraftTargets } from "@/shared/draftTargets";
import {
  getExpiryYear,
  ROSTER_SIZE,
  roundMoney,
  SALARY_CAP,
} from "@/shared/league";

/** What the person plans to pay for players, by player id */
type Projections = Record<string, number>;

/** What every team has left to spend, and a plan for the rest of a roster. */
export function CapPage() {
  const { season, auction, freeAgents, rosters, myTeamId, getTeam } =
    useAuction();
  const { data, error, isFetching, refetch } = useQuery(
    trpc.cap.get.queryOptions(undefined, { refetchInterval: 5 * 60_000 }),
  );
  const [teamId, setTeamId] = useState(
    myTeamId ?? season.franchises[0]?.id ?? "",
  );
  const [projections, setProjections] = useState<Projections>({});
  const selectTeam = (id: string) => {
    setTeamId(id);
    setProjections({});
  };

  // Only without anything to show: a failed refresh keeps what there was
  if (error && !data) {
    return (
      <StatusMessage
        title="No word from MFL"
        description={
          <p role="alert">
            The cap tracker reads rosters from MFL, which can&apos;t be reached
            right now. Try again in a minute.
          </p>
        }
      >
        <Button size="lg" disabled={isFetching} onClick={() => void refetch()}>
          <RotateCcw />
          Try again
        </Button>
      </StatusMessage>
    );
  }

  if (!data) {
    // Kept players from the season, to guess how many rows are coming
    const kept = rosters.find(({ franchise }) => franchise.id === teamId);

    return (
      <CapLayout teamId={teamId} caps={null} onSelectTeam={selectTeam}>
        <TeamRoster
          name={getTeam(teamId)?.name}
          cap={null}
          players={[]}
          adjustments={0}
          loadingRows={Math.max(kept?.players.length ?? 0, 1)}
        />
        <div className="flex flex-col gap-4">
          <TargetsCard targets={null} />
          <AvailableCard players={null} />
        </div>
      </CapLayout>
    );
  }

  const players = new Map(data.players.map((player) => [player.id, player]));
  const onMfl = new Set(
    data.rosters.flatMap((roster) => roster.players.map(({ id }) => id)),
  );
  const teams = data.rosters.map((roster) => {
    // Signed here, but not on MFL yet
    const signed = Object.entries(auction.signings).flatMap(([id, signing]) =>
      signing.teamId === roster.id && !onMfl.has(id)
        ? [
            {
              id,
              salary: signing.salary,
              contractYear: getExpiryYear(season.year, signing.years ?? 1),
            },
          ]
        : [],
    );
    const list = [...roster.players, ...signed].map((item): RosterPlayer => {
      const { id, salary } = item;
      const player = players.get(id);

      return {
        id,
        salary,
        name: player?.name ?? `Player ${id}`,
        position: player?.position ?? "",
        nflTeam: player?.nflTeam ?? "",
        bye: player?.bye ?? null,
        // MFL leaves the year out of a one-year contract
        contractYear: item.contractYear ?? season.year,
      };
    });

    return {
      id: roster.id,
      players: list,
      adjustments: roster.adjustments,
      cap: getCapSummary(list, roster.adjustments),
    };
  });
  const taken = new Set(
    teams.flatMap((team) => team.players.map(({ id }) => id)),
  );
  const team = teams.find(({ id }) => id === teamId);
  const projected = Object.entries(projections).flatMap(
    ([id, salary]): RosterPlayer[] => {
      const player = players.get(id);
      if (!player || taken.has(id)) return [];

      return [
        {
          ...player,
          salary,
          contractYear: null,
          plan: {
            setSalary: (next) =>
              setProjections((current) => ({ ...current, [id]: next })),
            remove: () =>
              setProjections((current) =>
                Object.fromEntries(
                  Object.entries(current).filter(([key]) => key !== id),
                ),
              ),
          },
        },
      ];
    },
  );
  const roster = [...(team?.players ?? []), ...projected];
  const cap = getCapSummary(roster, team?.adjustments ?? 0);
  // Still to be auctioned, so the price is only where bidding starts
  const openingBids = new Map(
    freeAgents
      .filter(({ id }) => !(id in auction.signings))
      .map(({ id, salary }) => [id, salary]),
  );
  const available = data.players
    .filter(({ id }) => !taken.has(id) && !(id in projections))
    .map((player): PricedPlayer => {
      const openingBid = openingBids.get(player.id);
      const price = openingBid ?? player.salary;

      return {
        ...player,
        price,
        isAuctioned: openingBid !== undefined,
        affordability:
          price === null ? null : getAffordability(cap, player.position, price),
        overBy: cap.openSpots
          ? Math.max(roundMoney((price ?? 0) - cap.maxBid), 0)
          : 0,
        add: () =>
          setProjections((current) => ({
            ...current,
            [player.id]: price ?? 1,
          })),
      };
    });
  const targets = getDraftTargets(
    available.filter(({ affordability }) => affordability === "fits"),
    roster,
  );

  return (
    <CapLayout
      teamId={teamId}
      caps={new Map(teams.map((item) => [item.id, item.cap]))}
      onSelectTeam={selectTeam}
    >
      <TeamRoster
        name={getTeam(teamId)?.name}
        cap={cap}
        players={roster}
        adjustments={team?.adjustments ?? 0}
      />
      <div className="flex flex-col gap-4">
        {targets.length > 0 && <TargetsCard targets={targets} />}
        <AvailableCard players={available} />
      </div>
    </CapLayout>
  );
}

type CapLayoutProps = {
  teamId: string;
  /** By team id; `null` while they load */
  caps: Map<string, CapSummary> | null;
  onSelectTeam: (teamId: string) => void;
  children: ReactNode;
};

/** The header and teams, above two columns. */
function CapLayout({ teamId, caps, onSelectTeam, children }: CapLayoutProps) {
  const { season } = useAuction();

  return (
    <main
      aria-busy={!caps}
      className="mx-auto flex max-w-400 flex-col gap-section p-page py-8"
    >
      <PageHeader
        title="Cap tracker"
        description={`Rosters from MFL plus signings here. Each team has ${formatMoney(SALARY_CAP)} for ${ROSTER_SIZE} players.`}
      />
      <section
        aria-label="Teams"
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
      >
        {season.franchises.map((team) => (
          <TeamCard
            key={team.id}
            team={team}
            cap={caps?.get(team.id) ?? null}
            isSelected={team.id === teamId}
            onSelect={() => onSelectTeam(team.id)}
          />
        ))}
      </section>
      <div className="grid items-start gap-4 *:min-w-0 lg:grid-cols-2">
        {children}
      </div>
    </main>
  );
}

type TeamRosterProps = {
  name: string | undefined;
  /** `null` while it loads */
  cap: CapSummary | null;
  players: RosterPlayer[];
  adjustments: number;
  loadingRows?: number;
};

/** A team's room and its players. */
function TeamRoster({
  name,
  cap,
  players,
  adjustments,
  loadingRows,
}: TeamRosterProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{name}</CardTitle>
        <CardDescription>
          {!cap ? (
            <SkeletonText>Still needs QB, RB, WR</SkeletonText>
          ) : cap.missing.length ? (
            `Still needs ${cap.missing.join(", ")}`
          ) : (
            "Every starting spot is covered"
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <RoomSummary cap={cap} players={players} />
        <RosterTable players={players} loadingRows={loadingRows} />
        {adjustments !== 0 && (
          <p className="flex justify-between px-3 text-sm text-muted-foreground sm:px-4">
            <span>Cap charges</span>
            <span className="tabular-nums">{formatMoney(adjustments)}</span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
