import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Plus,
  X,
} from "lucide-react";

import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { cn } from "@/client/components/shadcn/lib/utils";
import { Badge } from "@/client/components/shadcn/ui/badge";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { DataTable } from "@/client/components/table/DataTable";
import {
  createDataTableColumnHelper,
  WIDE_ONLY,
} from "@/client/components/table/tableFeatures";
import { TeamLogo } from "@/client/components/TeamLogo";
import { useAuction } from "@/client/context/auction";
import { useCommissioner } from "@/client/hooks/useCommissioner";
import { PlayerPickerDialog } from "@/client/pages/commissioner/players/PlayerPickerDialog";
import { trpc } from "@/client/router/trpc";
import { ENTRIES_PER_TEAM } from "@/shared/league";

/** Every team's picks, or the order. Hidden until asked for. */
export function Picks() {
  const { stage } = useAuction().auction;

  // The key hides it again in the next stage, so open picks don't show the order
  return <SecretCard key={stage} isEntry={stage === "entry"} />;
}

function SecretCard({ isEntry }: { isEntry: boolean }) {
  const [isShown, setIsShown] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEntry ? "Picks" : "Order"}</CardTitle>
        <CardDescription>
          {isEntry
            ? "See and change any team's picks. This spoils the reveal."
            : "Move players by hand. This spoils the reveal."}
        </CardDescription>
        <CardAction>
          <Button
            variant="secondary"
            onClick={() => {
              if (!isEntry && !isShown) setIsConfirming(true);
              else setIsShown(!isShown);
            }}
          >
            {isShown ? <EyeOff /> : <Eye />}
            {isShown ? "Hide" : "Show"}
          </Button>
        </CardAction>
      </CardHeader>
      {isShown && (
        <CardContent>{isEntry ? <TeamPicks /> : <Order />}</CardContent>
      )}
      <ConfirmDialog
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={() => setIsShown(true)}
        title="Show the order?"
        description="You'll see which players were picked and when they're up, which spoils the reveal for you. Nobody else sees it."
        confirmLabel="Show the order"
        cancelLabel="Keep it hidden"
        variant="default"
      />
    </Card>
  );
}

/** What only the commissioner can see, read again after every change. */
function useSecrets() {
  const { serverTime } = useAuction().auction;
  const secrets = useQuery(trpc.commissioner.secrets.queryOptions());
  const { refetch } = secrets;
  useEffect(() => void refetch(), [refetch, serverTime]);

  return secrets;
}

type TeamRow = {
  id: string;
  name: string;
  picks: { id: string; name: string; remove: () => void }[];
  isLocked: boolean;
  isPending: boolean;
  add: () => void;
  toggleLock: () => void;
};

const teamColumnHelper = createDataTableColumnHelper<TeamRow>();

const teamColumns = [
  teamColumnHelper.accessor("name", {
    header: "Team",
    meta: { className: "whitespace-normal" },
    cell: ({ row: { original: team } }) => (
      <span className="flex items-center gap-2 font-medium text-navy-50">
        <TeamLogo teamId={team.id} className="size-7 max-sm:hidden" />
        {team.name}
      </span>
    ),
  }),
  teamColumnHelper.accessor(({ picks }) => picks.length, {
    id: "picks",
    header: "Picks",
    meta: { className: "whitespace-normal" },
    cell: ({ row: { original: team } }) => (
      <span className="flex flex-wrap items-center gap-1.5">
        {team.picks.map((pick) => (
          <span
            key={pick.id}
            className="flex items-center rounded-md border bg-surface-raised ps-2.5"
          >
            <span className={cn({ "py-1.5 pe-2.5": team.isLocked })}>
              {pick.name}
            </span>
            {!team.isLocked && (
              <Button
                size="icon"
                variant="ghost"
                className="size-8"
                disabled={team.isPending}
                aria-label={`Remove ${pick.name} from ${team.name}`}
                onClick={pick.remove}
              >
                <X />
              </Button>
            )}
          </span>
        ))}
        {team.isLocked && !team.picks.length && (
          <span className="text-muted-foreground">Chose no picks</span>
        )}
        {!team.isLocked && team.picks.length < ENTRIES_PER_TEAM && (
          <Button
            size="sm"
            variant="outline"
            aria-label={`Add a player for ${team.name}`}
            disabled={team.isPending}
            onClick={team.add}
          >
            <Plus />
            Add
          </Button>
        )}
      </span>
    ),
  }),
  teamColumnHelper.accessor(({ isLocked }) => Number(isLocked), {
    id: "status",
    header: "Status",
    meta: { className: WIDE_ONLY },
    cell: ({ row }) =>
      row.original.isLocked ? (
        <Badge variant="success">Locked in</Badge>
      ) : (
        <span className="text-muted-foreground">Not locked in</span>
      ),
  }),
  teamColumnHelper.display({
    id: "lock",
    header: "Lock",
    meta: { isHeaderHidden: true, isEnd: true, className: "ps-0" },
    cell: ({ row: { original: team } }) => (
      <Button
        size="sm"
        variant={team.isLocked ? "secondary" : "outline"}
        aria-label={
          team.isLocked
            ? `Unlock ${team.name}'s picks`
            : `Lock in ${team.name}'s picks`
        }
        disabled={team.isPending}
        onClick={team.toggleLock}
      >
        {team.isLocked ? <LockOpen /> : <Lock />}
        <span className="max-sm:sr-only">
          {team.isLocked ? "Unlock" : "Lock in"}
        </span>
      </Button>
    ),
  }),
];

function TeamPicks() {
  const { season, auction, getTeam } = useAuction();
  const { data } = useSecrets();
  const actFor = useMutation(trpc.commissioner.actFor.mutationOptions());
  const [addingTo, setAddingTo] = useState<string | null>(null);
  if (!data) return null;
  const save = (teamId: string, playerIds: string[]) =>
    actFor.mutate({ type: "enter", teamId, playerIds });

  return (
    <>
      <DataTable
        label="Picks by team"
        columns={teamColumns}
        data={season.franchises.map(({ id, name }): TeamRow => {
          const picks = data.entries[id] ?? [];
          const isLocked = auction.locked.includes(id);

          return {
            id,
            name,
            picks: picks.map((playerId) => ({
              id: playerId,
              name:
                season.candidates.find((player) => player.id === playerId)
                  ?.name ?? playerId,
              remove: () =>
                save(
                  id,
                  picks.filter((pick) => pick !== playerId),
                ),
            })),
            isLocked,
            isPending: actFor.isPending,
            add: () => setAddingTo(id),
            toggleLock: () =>
              actFor.mutate({ type: "lock", teamId: id, isLocked: !isLocked }),
          };
        })}
        getRowId={({ id }) => id}
        emptyText="No teams"
      />
      {addingTo && (
        <PlayerPickerDialog
          title={`Add a pick for ${getTeam(addingTo)?.name}`}
          description="Another team can have picked the same player."
          excludeIds={data.entries[addingTo]}
          onSelect={(playerId) =>
            save(addingTo, [...(data.entries[addingTo] ?? []), playerId])
          }
          onClose={() => setAddingTo(null)}
        />
      )}
    </>
  );
}

type OrderRow = {
  id: string;
  place: number;
  name: string;
  position: string;
  isPending: boolean;
  isLast: boolean;
  move: (by: number) => void;
};

const orderColumnHelper = createDataTableColumnHelper<OrderRow>();

// Not sortable: the rows are the order
const orderColumns = [
  orderColumnHelper.accessor("place", {
    header: "#",
    enableSorting: false,
    meta: { className: "w-12 font-display text-highlight tabular-nums" },
  }),
  orderColumnHelper.accessor("name", {
    header: "Player",
    enableSorting: false,
    meta: { className: "whitespace-normal font-medium text-navy-50" },
  }),
  orderColumnHelper.accessor("position", {
    header: "Pos",
    enableSorting: false,
  }),
  orderColumnHelper.display({
    id: "move",
    header: "Move",
    meta: { isHeaderHidden: true, isEnd: true },
    cell: ({ row: { original: player } }) => (
      <span className="flex justify-end">
        <Button
          size="icon"
          variant="ghost"
          aria-label={`Move ${player.name} up`}
          disabled={player.isPending || player.place === 1}
          onClick={() => player.move(-1)}
        >
          <ArrowUp />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label={`Move ${player.name} down`}
          disabled={player.isPending || player.isLast}
          onClick={() => player.move(1)}
        >
          <ArrowDown />
        </Button>
      </span>
    ),
  }),
];

function Order() {
  const { season } = useAuction();
  const { data } = useSecrets();
  const { control, isPending } = useCommissioner();
  if (!data) return null;

  const move = (from: number, to: number) => {
    const playerIds = [...data.order];
    const [id] = playerIds.splice(from, 1);
    if (id) playerIds.splice(to, 0, id);
    control({ type: "setOrder", playerIds });
  };

  return (
    <DataTable
      label="Order"
      columns={orderColumns}
      data={data.order.map((id, index): OrderRow => {
        const player = season.candidates.find((other) => other.id === id);

        return {
          id,
          place: index + 1,
          name: player?.name ?? id,
          position: player?.position ?? "–",
          isPending,
          isLast: index === data.order.length - 1,
          move: (by) => move(index, index + by),
        };
      })}
      getRowId={({ id }) => id}
      emptyText="No players"
    />
  );
}
