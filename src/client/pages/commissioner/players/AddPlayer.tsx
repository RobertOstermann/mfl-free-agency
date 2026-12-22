import { useDeferredValue, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/client/components/shadcn/ui/button";
import { Input } from "@/client/components/shadcn/ui/input";
import { DataTable } from "@/client/components/table/DataTable";
import {
  createDataTableColumnHelper,
  WIDE_ONLY,
} from "@/client/components/table/tableFeatures";
import { TeamSelect } from "@/client/components/TeamSelect";
import { useAuction } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";
import { comparePositions } from "@/client/utilities/positions";

type FoundPlayer = { id: string; name: string };

type FoundRow = FoundPlayer & {
  position: string;
  nflTeam: string;
  /** The league team that has the player under contract */
  team: string | undefined;
  select: () => void;
};

const columnHelper = createDataTableColumnHelper<FoundRow>();

const columns = [
  columnHelper.accessor("name", {
    header: "Player",
    meta: { className: "whitespace-normal" },
    cell: ({ row: { original: player } }) => (
      <>
        <span className="font-medium text-navy-50">{player.name}</span>{" "}
        <span className="text-muted-foreground">{player.nflTeam}</span>
      </>
    ),
  }),
  columnHelper.accessor("position", {
    header: "Pos",
    sortFn: (a, b) =>
      comparePositions(a.original.position, b.original.position),
  }),
  columnHelper.accessor("team", {
    header: "Under contract with",
    sortUndefined: "last",
    meta: { className: WIDE_ONLY },
    cell: (info) => info.getValue() ?? "–",
  }),
  columnHelper.display({
    id: "select",
    header: "Select",
    meta: { isHeaderHidden: true, isEnd: true, className: "ps-0" },
    cell: ({ row: { original: player } }) => (
      <Button
        size="sm"
        variant="outline"
        aria-label={`Select ${player.name}`}
        onClick={player.select}
      >
        Select
      </Button>
    ),
  }),
];

/** Makes a player eligible whose contract didn't end. */
export function AddPlayer() {
  const { season, getTeam } = useAuction();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<FoundPlayer | null>(null);
  const [teamId, setTeamId] = useState(season.franchises[0]?.id ?? "");
  const query = useDeferredValue(search.trim());
  const isSearching = query.length >= 2;
  const found = useQuery(
    trpc.commissioner.findPlayers.queryOptions(
      { search: query },
      // Who is eligible changes, so an earlier answer can be wrong
      { enabled: isSearching, staleTime: 0 },
    ),
  );
  const add = useMutation(trpc.commissioner.addPlayer.mutationOptions());

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="font-medium">Add a player</h3>
        <p className="text-sm text-muted-foreground">
          For someone up for auction although the contract didn&apos;t end.
        </p>
      </div>
      <Input
        type="search"
        aria-label="Find a player to add"
        placeholder="Find a player to add"
        disabled={add.isPending}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setSelected(null);
        }}
      />
      {isSearching && !selected && (
        <>
          {found.data && (
            <DataTable
              label="Players to add"
              columns={columns}
              data={found.data.map((player) => ({
                ...player,
                team: player.teamId ? getTeam(player.teamId)?.name : undefined,
                select: () => {
                  setSelected(player);
                  setSearch("");
                  if (player.teamId) setTeamId(player.teamId);
                },
              }))}
              getRowId={({ id }) => id}
              emptyText="No one else by that name."
            />
          )}
          {found.error && (
            <p role="alert" className="text-sm text-destructive">
              {found.error.message}
            </p>
          )}
        </>
      )}
      {selected && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 truncate">
            {selected.name}, with rights to
          </span>
          <TeamSelect
            label={`Rights to ${selected.name}`}
            value={teamId}
            disabled={add.isPending}
            onChange={setTeamId}
          />
          <Button
            disabled={add.isPending}
            onClick={() =>
              add.mutate(
                { id: selected.id, teamId },
                {
                  onSuccess: () => {
                    toast.success(`${selected.name} is eligible`);
                    setSelected(null);
                  },
                },
              )
            }
          >
            <Plus />
            {add.isPending ? "Reading MFL…" : "Add"}
          </Button>
        </div>
      )}
    </section>
  );
}
