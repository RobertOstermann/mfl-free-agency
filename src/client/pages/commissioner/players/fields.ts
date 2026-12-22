import { formatMoney } from "@/client/utilities/format";
import { getNflTeam } from "@/shared/nfl";
import type { CandidateEdit } from "@/shared/season";

/** What each field the commissioner can correct is called */
export const FIELD_LABELS: Record<keyof CandidateEdit, string> = {
  position: "Position",
  nflTeam: "NFL team",
  salary: "Salary",
  age: "Age",
  rank: "Rank",
  average: "Points per game",
};

/** A field's value as text. */
export function formatField(player: CandidateEdit, field: keyof CandidateEdit) {
  if (field === "salary") return formatMoney(player.salary);
  if (field === "nflTeam") return getNflTeam(player.nflTeam).name;

  return String(player[field] ?? "–");
}
