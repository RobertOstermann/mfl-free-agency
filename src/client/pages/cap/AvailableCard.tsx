import { Plus } from "lucide-react";

import { Badge } from "@/client/components/shadcn/ui/badge";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { DataTable } from "@/client/components/table/DataTable";
import { PositionFilter } from "@/client/components/table/PositionFilter";
import {
  createDataTableColumnHelper,
  WIDE_ONLY,
} from "@/client/components/table/tableFeatures";
import { formatMoney } from "@/client/utilities/format";
import { comparePositions } from "@/client/utilities/positions";
import type { Affordability } from "@/shared/cap";
import type { AvailablePlayer } from "@/shared/draftTargets";

export type PricedPlayer = AvailablePlayer & {
  /** What the player costs, or `null` when MFL has no salary for them */
  price: number | null;
  /** The price is where bidding starts, not the final one */
  isAuctioned: boolean;
  affordability: Affordability | null;
  /** How far the price is above the most the team can pay */
  overBy: number;
  add: () => void;
};

const AFFORDABILITY_ORDER = { fits: 0, tight: 1, over: 2 };

function Fit({ player }: { player: PricedPlayer }) {
  switch (player.affordability) {
    case "fits":
      return <Badge variant="success">Fits</Badge>;
    case "tight":
      return <Badge variant="warning">Tight</Badge>;
    case "over":
      return (
        <span className="text-destructive tabular-nums">
          {player.overBy > 0 ? `${formatMoney(player.overBy)} over` : "No spot"}
        </span>
      );
    case null:
      return "–";
  }
}

const columnHelper = createDataTableColumnHelper<PricedPlayer>();

const columns = [
  columnHelper.accessor((player) => player.rank ?? undefined, {
    id: "rank",
    header: "Rank",
    sortUndefined: "last",
    enableGlobalFilter: false,
    meta: { className: WIDE_ONLY },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.accessor("name", {
    header: "Player",
    meta: { className: "whitespace-normal", placeholder: "Player Name CIN" },
    cell: ({ row: { original: player } }) => (
      <>
        <span className="font-medium text-navy-50">{player.name}</span>{" "}
        <span className="text-muted-foreground">
          {/* A phone has no room for the position's own column */}
          <span className="sm:hidden">{player.position} · </span>
          {player.nflTeam}
        </span>
      </>
    ),
  }),
  columnHelper.accessor("position", {
    header: "Pos",
    meta: { className: WIDE_ONLY },
    filterFn: "equals",
    enableGlobalFilter: false,
    sortFn: (a, b) =>
      comparePositions(a.original.position, b.original.position),
  }),
  columnHelper.accessor((player) => player.bye ?? undefined, {
    id: "bye",
    header: "Bye",
    sortUndefined: "last",
    enableGlobalFilter: false,
    meta: { className: WIDE_ONLY },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.accessor((player) => player.price ?? undefined, {
    id: "salary",
    header: "Salary",
    sortUndefined: "last",
    enableGlobalFilter: false,
    meta: { isEnd: true, placeholder: "$10.00" },
    cell: ({ row: { original: player } }) =>
      player.price === null ? (
        "–"
      ) : (
        <>
          {player.isAuctioned && (
            <span className="text-muted-foreground">from </span>
          )}
          {formatMoney(player.price)}
        </>
      ),
  }),
  columnHelper.accessor(
    ({ affordability }) =>
      affordability ? AFFORDABILITY_ORDER[affordability] : undefined,
    {
      id: "fit",
      header: "Fit",
      meta: { placeholder: "Fits" },
      sortUndefined: "last",
      enableGlobalFilter: false,
      // Set to `true` to leave out who the team can't pay for
      filterFn: ({ original: { affordability } }) =>
        affordability === "fits" || affordability === "tight",
      cell: ({ row }) => <Fit player={row.original} />,
    },
  ),
  columnHelper.display({
    id: "add",
    header: "Add",
    meta: { isHeaderHidden: true, isEnd: true, className: "ps-0" },
    cell: ({ row: { original: player } }) => (
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Add ${player.name}`}
        onClick={player.add}
      >
        <Plus />
      </Button>
    ),
  }),
];

const PAGE_SIZE = 15;

type AvailableCardProps = {
  /** `null` while they load */
  players: PricedPlayer[] | null;
};

function AvailableTable({ players }: AvailableCardProps) {
  return (
    <DataTable
      label="Available players"
      columns={columns}
      data={players ?? []}
      loadingRows={players ? 0 : PAGE_SIZE}
      getRowId={({ id }) => id}
      initialSorting={[{ id: "rank", desc: false }]}
      search="Find a player"
      pageSize={PAGE_SIZE}
      emptyText="No players match"
      toolbar={(table) => {
        const { columnFilters } = table.state;
        const position = columnFilters.find(({ id }) => id === "position");
        const isAffordable = columnFilters.some(({ id }) => id === "fit");

        return (
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="chip"
              aria-pressed={isAffordable}
              onClick={() =>
                table
                  .getColumn("fit")
                  ?.setFilterValue(isAffordable ? undefined : true)
              }
            >
              Can afford
            </Button>
            <span aria-hidden className="mx-1 w-px bg-border" />
            <PositionFilter
              value={position?.value}
              onChange={(value) =>
                table.getColumn("position")?.setFilterValue(value)
              }
            />
          </div>
        );
      }}
    />
  );
}

/** Everyone without a team, with their salary and whether it fits. */
export function AvailableCard({ players }: AvailableCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Available players</CardTitle>
        <CardDescription>
          Add one to see what is left after signing them. Tight means you can
          pay it, but not for every starting spot after that.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AvailableTable players={players} />
      </CardContent>
    </Card>
  );
}
