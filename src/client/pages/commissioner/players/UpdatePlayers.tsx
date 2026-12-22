import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/shadcn/ui/card";
import { useAuction } from "@/client/context/auction";
import { AddPlayer } from "@/client/pages/commissioner/players/AddPlayer";
import { EditedTable } from "@/client/pages/commissioner/players/EditedTable";
import { EditPlayerDialog } from "@/client/pages/commissioner/players/EditPlayerDialog";
import { EligibleTable } from "@/client/pages/commissioner/players/EligibleTable";
import { trpc } from "@/client/router/trpc";

const updated = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** The season's players: read again from MFL, corrected, or added. */
export function UpdatePlayers() {
  const { season } = useAuction();
  const [isConfirming, setIsConfirming] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = season.candidates.find(({ id }) => id === editingId);
  const edited = season.candidates.filter(({ isEdited }) => isEdited);
  const update = useMutation(
    trpc.commissioner.updatePlayers.mutationOptions({
      onSuccess: ({ count }) =>
        toast.success(`${count} eligible players are up to date`),
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Players and rosters</CardTitle>
        <CardDescription>
          Read from MFL {updated.format(season.updatedAt)}. Update after a trade
          or a dropped player. Picks, rights you changed, players you added and
          signings stay.
        </CardDescription>
        <CardAction>
          <Button
            variant="secondary"
            disabled={update.isPending}
            onClick={() => {
              if (edited.length > 0) setIsConfirming(true);
              else update.mutate();
            }}
          >
            <RefreshCw />
            {update.isPending ? "Reading MFL…" : "Update from MFL"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="font-medium">Edited players</h3>
            <p className="text-sm text-muted-foreground">
              Rights you change stay until you revert them. Updating from MFL
              replaces your other edits.
            </p>
          </div>
          <EditedTable onEdit={setEditingId} />
        </section>
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="font-medium">Eligible players</h3>
            <p className="text-sm text-muted-foreground">
              Rights belong to the team that had the player last season. Choose
              another team here, such as after a trade.
            </p>
          </div>
          <EligibleTable action="edit" onAction={setEditingId} />
        </section>
        <AddPlayer />
      </CardContent>
      {editing && (
        <EditPlayerDialog
          key={editing.id}
          player={editing}
          onClose={() => setEditingId(null)}
        />
      )}
      <ConfirmDialog
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={() => update.mutate()}
        title="Replace your edits?"
        description={`Updating replaces what you edited with MFL's values, for ${edited.map(({ name }) => name).join(", ")}.`}
        confirmLabel="Update and replace"
        cancelLabel="Keep my edits"
      />
    </Card>
  );
}
