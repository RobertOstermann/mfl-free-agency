import { X } from "lucide-react";

import { Badge } from "@/client/components/shadcn/ui/badge";
import { Button } from "@/client/components/shadcn/ui/button";
import { Input } from "@/client/components/shadcn/ui/input";
import { DataTable } from "@/client/components/table/DataTable";
import {
  createDataTableColumnHelper,
  WIDE_ONLY,
} from "@/client/components/table/tableFeatures";
import { formatMoney } from "@/client/utilities/format";
import { comparePositions } from "@/client/utilities/positions";

export type RosterPlayer = {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  bye: number | null;
  salary: number;
  /** The last season of the contract; `null` for a planned player */
  contractYear: number | null;
  /** Set for a player who is only planned, to change or remove them */
  plan?: { setSalary: (salary: number) => void; remove: () => void };
};

const columnHelper = createDataTableColumnHelper<RosterPlayer>();

const columns = [
  columnHelper.accessor("name", {
    header: "Player",
    meta: { className: "whitespace-normal", placeholder: "Player Name CIN" },
    cell: ({ row: { original: player } }) => (
      <>
        <span className="font-medium text-navy-50">{player.name}</span>{" "}
        <span className="text-muted-foreground">{player.nflTeam}</span>{" "}
        {player.plan && <Badge variant="outline">Planned</Badge>}
      </>
    ),
  }),
  columnHelper.accessor("position", {
    header: "Pos",
    sortFn: (a, b) =>
      comparePositions(a.original.position, b.original.position),
  }),
  columnHelper.accessor((player) => player.bye ?? undefined, {
    id: "bye",
    header: "Bye",
    sortUndefined: "last",
    meta: { className: WIDE_ONLY },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.accessor((player) => player.contractYear ?? undefined, {
    id: "contract",
    header: "Through",
    sortUndefined: "last",
    meta: { className: WIDE_ONLY, placeholder: "2027" },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.accessor("salary", {
    header: "Salary",
    meta: { isEnd: true, placeholder: "$10.00" },
    cell: ({ row: { original: player } }) =>
      player.plan ? (
        <span className="flex items-center justify-end gap-1">
          <Input
            type="number"
            min="0"
            step="0.25"
            aria-label={`Planned salary for ${player.name}`}
            className="w-22 text-end tabular-nums"
            value={player.salary}
            onChange={(event) =>
              player.plan?.setSalary(Math.max(Number(event.target.value), 0))
            }
          />
          <Button
            size="icon"
            variant="ghost"
            className="-me-2"
            aria-label={`Remove ${player.name}`}
            onClick={player.plan.remove}
          >
            <X />
          </Button>
        </span>
      ) : (
        formatMoney(player.salary)
      ),
  }),
];

type RosterTableProps = {
  players: RosterPlayer[];
  /** How many skeleton rows to show while the players load */
  loadingRows?: number;
};

/** A team's players and the ones planned for it, highest salary first. */
export function RosterTable({ players, loadingRows }: RosterTableProps) {
  return (
    <DataTable
      label="Roster"
      columns={columns}
      data={players}
      loadingRows={loadingRows}
      getRowId={({ id }) => id}
      initialSorting={[{ id: "salary", desc: true }]}
      emptyText="No players yet"
      getRowClassName={({ plan }) => (plan ? "bg-primary/10" : undefined)}
    />
  );
}
