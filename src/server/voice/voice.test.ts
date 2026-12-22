import { describe, expect, it } from "vitest";

import { getSpokenName } from "@/server/voice/voice";

describe("getSpokenName", () => {
  it.each([
    ["Kenneth Walker III", "Kenneth Walker the third"],
    ["Marvin Harrison Jr.", "Marvin Harrison Junior"],
    ["Amon-Ra St. Brown", "Amon-Ra Saint Brown"],
    ["Travis Etienne", "Travis Etienne"],
  ])("says %s as %s", (name, spoken) => {
    expect(getSpokenName(name)).toBe(spoken);
  });
});
