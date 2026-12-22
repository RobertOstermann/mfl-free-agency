import type { SyntheticEvent } from "react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { OptionSelect } from "@/client/components/OptionSelect";
import { SearchSelect } from "@/client/components/SearchSelect";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/client/components/shadcn/ui/dialog";
import { Input } from "@/client/components/shadcn/ui/input";
import { Label } from "@/client/components/shadcn/ui/label";
import { FIELD_LABELS } from "@/client/pages/commissioner/players/fields";
import { trpc } from "@/client/router/trpc";
import { MINIMUM_FREE_AGENT_SALARY } from "@/shared/league";
import { NFL_KEYWORDS, NFL_TEAMS_BY_ID } from "@/shared/nfl";
import type { Candidate, CandidateEdit } from "@/shared/season";
import { candidateEditSchema, POSITIONS } from "@/shared/season";

const NUMBERS = [
  {
    name: "salary",
    step: "0.01",
    min: MINIMUM_FREE_AGENT_SALARY,
    required: true,
  },
  { name: "age", step: "1", min: 18, required: false },
  { name: "rank", step: "1", min: 1, required: false },
  { name: "average", step: "0.01", min: undefined, required: false },
] as const;

const positions = Object.fromEntries(POSITIONS.map((id) => [id, id]));

type EditPlayerDialogProps = { player: Candidate; onClose: () => void };

/** Corrects a player, such as after a trade MFL doesn't have yet. */
export function EditPlayerDialog({ player, onClose }: EditPlayerDialogProps) {
  const [position, setPosition] = useState(player.position);
  const [nflTeam, setNflTeam] = useState(player.nflTeam);
  const edit = useMutation(trpc.commissioner.editPlayer.mutationOptions());
  const remove = useMutation(trpc.commissioner.removePlayer.mutationOptions());
  const isPending = edit.isPending || remove.isPending;

  const save = (values: unknown) => {
    const parsed = candidateEditSchema.safeParse(values);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0] as keyof CandidateEdit;
      toast.error(`Check this field: ${FIELD_LABELS[field]}`);

      return;
    }
    edit.mutate(
      { id: player.id, edit: parsed.data },
      {
        onSuccess: () => {
          toast.success(`${player.name} was updated`);
          onClose();
        },
      },
    );
  };

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const numbers = NUMBERS.map(({ name }) => {
      const value = data.get(name);

      return [name, value === "" || value === null ? null : Number(value)];
    });
    save({ position, nflTeam, ...Object.fromEntries(numbers) });
  };

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {player.name}</DialogTitle>
          <DialogDescription>
            Your changes last until you revert them or update from MFL.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="edit-nflTeam">{FIELD_LABELS.nflTeam}</Label>
              <SearchSelect
                id="edit-nflTeam"
                options={NFL_TEAMS_BY_ID}
                keywords={NFL_KEYWORDS}
                className="w-full"
                value={nflTeam}
                onChange={setNflTeam}
              />
            </div>
            <div>
              <Label htmlFor="edit-position">{FIELD_LABELS.position}</Label>
              <OptionSelect
                id="edit-position"
                options={positions}
                className="w-full"
                value={position}
                onChange={setPosition}
              />
            </div>
            {NUMBERS.map(({ name, ...props }) => (
              <div key={name}>
                <Label htmlFor={`edit-${name}`}>{FIELD_LABELS[name]}</Label>
                <Input
                  id={`edit-${name}`}
                  name={name}
                  type="number"
                  defaultValue={player[name] ?? ""}
                  {...props}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {player.isAdded && (
              <Button
                variant="destructive"
                className="me-auto"
                disabled={isPending}
                onClick={() =>
                  remove.mutate(
                    { id: player.id },
                    {
                      onSuccess: () => {
                        toast.success(`${player.name} is no longer eligible`);
                        onClose();
                      },
                    },
                  )
                }
              >
                Remove
              </Button>
            )}
            <Button variant="ghost" disabled={isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
