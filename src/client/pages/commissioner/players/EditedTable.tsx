import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Pencil, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/client/components/shadcn/ui/button";
import { DataTable } from "@/client/components/table/DataTable";
import { createDataTableColumnHelper } from "@/client/components/table/tableFeatures";
import { useAuction } from "@/client/context/auction";
import {
  FIELD_LABELS,
  formatField,
} from "@/client/pages/commissioner/players/fields";
import { trpc } from "@/client/router/trpc";
import { getChangedFields } from "@/shared/edits";
import type { Candidate } from "@/shared/season";

type EditedRow = {
  player: Candidate;
  /** The teams' names, when the rights were changed */
  rights: { from: string; to: string } | null;
  isPending: boolean;
  edit: () => void;
  revert: () => void;
};

function Changes({ row: { player, rights } }: { row: EditedRow }) {
  const { original, isEdited } = player;
  const changes = [
    ...(rights ? [{ label: "Rights", ...rights }] : []),
    ...(original
      ? getChangedFields(original, player).map((field) => ({
          label: FIELD_LABELS[field],
          from: formatField(original, field),
          to: formatField(player, field),
        }))
      : []),
  ];

  return (
    <ul className="flex flex-col gap-1">
      {changes.map(({ label, from, to }) => (
        <li key={label} className="flex flex-wrap items-center gap-x-1.5">
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums">{from}</span>
          <ArrowRight
            role="img"
            aria-label="changed to"
            className="size-3.5 text-muted-foreground"
          />
          <span className="font-medium text-navy-50 tabular-nums">{to}</span>
        </li>
      ))}
      {isEdited && !original && (
        <li className="text-muted-foreground">
          MFL&apos;s values weren&apos;t kept. Reverting reads them again.
        </li>
      )}
    </ul>
  );
}

const columnHelper = createDataTableColumnHelper<EditedRow>();

const columns = [
  columnHelper.accessor(({ player }) => player.name, {
    id: "name",
    header: "Player",
    meta: { className: "whitespace-normal font-medium text-navy-50" },
  }),
  columnHelper.display({
    id: "changes",
    header: "Changes from MFL",
    meta: { className: "whitespace-normal" },
    cell: ({ row }) => <Changes row={row.original} />,
  }),
  columnHelper.display({
    id: "actions",
    header: "Actions",
    meta: { isHeaderHidden: true, isEnd: true },
    cell: ({ row: { original: row } }) => (
      <span className="flex justify-end gap-1">
        <Button
          size="icon"
          variant="ghost"
          aria-label={`Edit ${row.player.name}`}
          disabled={row.isPending}
          onClick={row.edit}
        >
          <Pencil />
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Revert ${row.player.name} to MFL`}
          disabled={row.isPending}
          onClick={row.revert}
        >
          <RotateCcw />
          <span className="max-sm:sr-only">Revert to MFL</span>
        </Button>
      </span>
    ),
  }),
];

/** Every player the commissioner edited: what MFL had, and what it is now. */
export function EditedTable({ onEdit }: { onEdit: (id: string) => void }) {
  const { season, auction, getTeam } = useAuction();
  const getName = (id: string) => getTeam(id)?.name ?? id;
  const revert = useMutation(trpc.commissioner.revertPlayer.mutationOptions());

  return (
    <DataTable
      label="Edited players"
      columns={columns}
      data={season.candidates.flatMap((player): EditedRow[] => {
        const teamId = auction.rights[player.id];
        if (!player.isEdited && !teamId) return [];

        return [
          {
            player,
            rights: teamId
              ? { from: getName(player.rightsTeamId), to: getName(teamId) }
              : null,
            isPending: revert.isPending,
            edit: () => onEdit(player.id),
            revert: () =>
              revert.mutate(
                { id: player.id },
                {
                  onSuccess: () =>
                    toast.success(`${player.name} has MFL's values again`),
                },
              ),
          },
        ];
      })}
      getRowId={({ player }) => player.id}
      initialSorting={[{ id: "name", desc: false }]}
      getRowClassName={() => "[&>td]:align-top"}
      emptyText="No edits. Every player has MFL's values."
    />
  );
}
