import { describe, expect, it } from "vitest";

import {
  applyEdit,
  getChangedFields,
  getEditable,
  revertEdit,
} from "@/shared/edits";
import type { Candidate } from "@/shared/season";

const player: Candidate = {
  id: "10001",
  name: "Test Player",
  position: "RB",
  nflTeam: "SFO",
  salary: 5,
  rank: 3,
  average: 12.5,
  age: 25,
  rightsTeamId: "0001",
  espnId: null,
};
const mfl = getEditable(player);

describe("applyEdit", () => {
  it("keeps MFL's values through several edits", () => {
    const once = applyEdit(player, { ...mfl, salary: 8 });
    const twice = applyEdit(once, { ...mfl, salary: 9, nflTeam: "DAL" });

    expect(twice).toMatchObject({ salary: 9, isEdited: true, original: mfl });
    expect(getChangedFields(mfl, twice)).toEqual(["nflTeam", "salary"]);
    expect(revertEdit(twice, mfl)).toEqual(player);
  });

  it("doesn't count a player as edited when nothing differs from MFL", () => {
    const edited = applyEdit(player, { ...mfl, salary: 8 });

    expect(applyEdit(player, mfl)).toEqual(player);
    expect(applyEdit(edited, mfl)).toEqual(player);
  });

  it("doesn't take earlier edits for MFL's values", () => {
    const edited = applyEdit(
      { ...player, isEdited: true },
      { ...mfl, salary: 8 },
    );

    expect(edited.isEdited).toBe(true);
    expect(edited.original).toBeUndefined();
  });
});
