import { Pencil } from "lucide-react";

import { Badge } from "@/client/components/shadcn/ui/badge";
import { Button } from "@/client/components/shadcn/ui/button";
import { DataTable } from "@/client/components/table/DataTable";
import { PositionFilter } from "@/client/components/table/PositionFilter";
import {
  createDataTableColumnHelper,
  WIDE_ONLY,
} from "@/client/components/table/tableFeatures";
import { TeamSelect } from "@/client/components/TeamSelect";
import { useAuction } from "@/client/context/auction";
import { useCommissioner } from "@/client/hooks/useCommissioner";
import { formatMoney } from "@/client/utilities/format";
import { comparePositions } from "@/client/utilities/positions";
import { getPlayer } from "@/shared/auction/engine";
import type { Candidate } from "@/shared/season";

/** What the button in each row does */
type Action = "edit" | "select";

type EligibleRow = Candidate & {
  rightsTeam: string;
  isRightsChanged: boolean;
  isPending: boolean;
  setRights: (teamId: string) => void;
  action: Action;
  act: () => void;
};

const columnHelper = createDataTableColumnHelper<EligibleRow>();

const columns = [
  columnHelper.accessor("name", {
    header: "Player",
    meta: { className: "whitespace-normal" },
    cell: ({ row: { original: player } }) => (
      <>
        <span className="font-medium text-navy-50">{player.name}</span>{" "}
        <span className="text-muted-foreground">
          {/* A phone has no room for the position's own column */}
          <span className="sm:hidden">{player.position} · </span>
          {player.nflTeam}
        </span>{" "}
        {(player.isEdited || player.isRightsChanged) && (
          <Badge variant="highlight">Edited</Badge>
        )}{" "}
        {player.isAdded && <Badge variant="outline">Added</Badge>}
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
  columnHelper.accessor("rightsTeam", {
    header: "Rights",
    cell: ({ row: { original: player } }) =>
      player.action === "edit" ? (
        <TeamSelect
          label={`Rights to ${player.name}`}
          className="w-32 sm:w-44"
          value={player.rightsTeamId}
          disabled={player.isPending}
          onChange={player.setRights}
        />
      ) : (
        player.rightsTeam
      ),
  }),
  columnHelper.accessor((player) => player.age ?? undefined, {
    id: "age",
    header: "Age",
    sortUndefined: "last",
    sortDescFirst: false,
    enableGlobalFilter: false,
    meta: { isEnd: true, className: "hidden lg:table-cell" },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.accessor((player) => player.rank ?? undefined, {
    id: "rank",
    header: "Rank",
    sortUndefined: "last",
    sortDescFirst: false,
    enableGlobalFilter: false,
    meta: { isEnd: true, className: "hidden lg:table-cell" },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.accessor((player) => player.average ?? undefined, {
    id: "average",
    header: "Avg",
    sortUndefined: "last",
    sortDescFirst: true,
    enableGlobalFilter: false,
    meta: { isEnd: true, className: WIDE_ONLY },
    cell: (info) => info.getValue()?.toFixed(1) ?? "–",
  }),
  columnHelper.accessor("salary", {
    header: "Salary",
    sortDescFirst: true,
    enableGlobalFilter: false,
    meta: { isEnd: true, className: WIDE_ONLY },
    cell: (info) => formatMoney(info.getValue()),
  }),
  columnHelper.display({
    id: "action",
    header: "Action",
    meta: { isHeaderHidden: true, isEnd: true, className: "ps-0" },
    cell: ({ row: { original: player } }) =>
      player.action === "edit" ? (
        <Button
          size="icon"
          variant="ghost"
          aria-label={`Edit ${player.name}`}
          onClick={player.act}
        >
          <Pencil />
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          aria-label={`Select ${player.name}`}
          onClick={player.act}
        >
          Select
        </Button>
      ),
  }),
];

type EligibleTableProps = {
  action: Action;
  /** Players to leave out, such as ones already picked */
  excludeIds?: string[];
  onAction: (id: string) => void;
};

/** Every eligible player, to change the rights and edit them, or to select one. */
export function EligibleTable({
  action,
  excludeIds = [],
  onAction,
}: EligibleTableProps) {
  const { season, auction, getTeam } = useAuction();
  const { control, isPending } = useCommissioner();

  return (
    <DataTable
      label="Eligible players"
      columns={columns}
      data={season.candidates
        .filter(({ id }) => !excludeIds.includes(id))
        .map((candidate): EligibleRow => {
          const player =
            getPlayer(season, auction.rights, candidate.id) ?? candidate;

          return {
            ...player,
            rightsTeam:
              getTeam(player.rightsTeamId)?.name ?? player.rightsTeamId,
            isRightsChanged: player.rightsTeamId !== candidate.rightsTeamId,
            isPending,
            setRights: (teamId) =>
              control({ type: "setRights", playerId: player.id, teamId }),
            action,
            act: () => onAction(player.id),
          };
        })}
      getRowId={({ id }) => id}
      initialSorting={[{ id: "average", desc: true }]}
      search="Find a player or MFL team"
      pageSize={10}
      emptyText="No players match"
      toolbar={(table) => (
        <div className="flex flex-wrap gap-1.5">
          <PositionFilter
            value={
              table.state.columnFilters.find(({ id }) => id === "position")
                ?.value
            }
            onChange={(value) =>
              table.getColumn("position")?.setFilterValue(value)
            }
          />
        </div>
      )}
    />
  );
}
