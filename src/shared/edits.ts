import type { Candidate, CandidateEdit } from "@/shared/season";

const FIELDS = [
  "position",
  "nflTeam",
  "salary",
  "age",
  "rank",
  "average",
] as const satisfies (keyof CandidateEdit)[];

/** Only what the commissioner can correct about a player. */
export const getEditable = ({
  position,
  nflTeam,
  salary,
  age,
  rank,
  average,
}: CandidateEdit): CandidateEdit => ({
  position,
  nflTeam,
  salary,
  age,
  rank,
  average,
});

/** The fields that differ between two versions of a player. */
export const getChangedFields = (from: CandidateEdit, to: CandidateEdit) =>
  FIELDS.filter((field) => from[field] !== to[field]);

/** Put MFL's values back, so the player no longer counts as edited. */
export function revertEdit(
  player: Candidate,
  original: CandidateEdit,
): Candidate {
  const reverted = { ...player, ...getEditable(original) };
  delete reverted.isEdited;
  delete reverted.original;

  return reverted;
}

/**
 * Correct a player, keeping what MFL had. A player who is changed back to that
 * by hand no longer counts as edited.
 */
export function applyEdit(player: Candidate, edit: CandidateEdit): Candidate {
  // Edited before the original was kept: the values now aren't MFL's
  const original =
    player.original ?? (player.isEdited ? undefined : getEditable(player));
  if (original && getChangedFields(original, edit).length === 0) {
    return revertEdit(player, original);
  }

  return {
    ...player,
    ...getEditable(edit),
    isEdited: true,
    ...(original && { original }),
  };
}
