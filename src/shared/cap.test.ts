import { describe, expect, it } from "vitest";

import {
  getAffordability,
  getCapSummary,
  getMaxBidWithStarters,
} from "@/shared/cap";

describe("getCapSummary", () => {
  it("holds back money for the spots left after the next signing", () => {
    const summary = getCapSummary([{ position: "QB", salary: 25 }], 5);

    expect(summary.spent).toBe(30);
    expect(summary.room).toBe(95);
    expect(summary.openSpots).toBe(15);
    // 95 - 14 × 1.72
    expect(summary.maxBid).toBe(70.92);
    expect(summary.missing).toEqual(["RB", "RB", "WR", "WR", "PK", "Def"]);
    // 95 - (2.06×2 + 3.35×2 + 2.39 + 5.5) - 8 × 1.72
    expect(summary.maxBidWithStarters).toBe(62.53);
  });

  it("has nothing to spend with a full roster", () => {
    const players = Array.from({ length: 16 }, () => ({
      position: "RB",
      salary: 1,
    }));

    expect(getCapSummary(players, 0)).toMatchObject({
      openSpots: 0,
      maxBid: 0,
    });
  });
});

describe("getMaxBidWithStarters", () => {
  const summary = getCapSummary([{ position: "QB", salary: 25 }], 5);

  it("counts a needed player as one of the starters", () => {
    // 95 - (2.06 + 3.35×2 + 2.39 + 5.5) - 9 × 1.72
    expect(getMaxBidWithStarters(summary, "RB")).toBe(62.87);
  });

  it("holds back every missing starter for any other player", () => {
    expect(getMaxBidWithStarters(summary, "TE")).toBe(
      summary.maxBidWithStarters,
    );
  });

  it("allows nothing when the spots left are all for starters", () => {
    const players = ["QB", "RB", "RB", "WR", "WR", "PK"].map((position) => ({
      position,
      salary: 1,
    }));
    const bench = Array.from({ length: 9 }, () => ({
      position: "TE",
      salary: 1,
    }));
    const oneSpot = getCapSummary([...players, ...bench], 0);

    expect(getMaxBidWithStarters(oneSpot, "TE")).toBe(0);
    expect(getMaxBidWithStarters(oneSpot, "Def")).toBe(110);
    expect(getAffordability(oneSpot, "TE", 5)).toBe("tight");
    expect(getAffordability(oneSpot, "Def", 5)).toBe("fits");
  });
});

describe("getAffordability", () => {
  const summary = getCapSummary([{ position: "QB", salary: 25 }], 5);

  it("compares a price with both limits", () => {
    expect(getAffordability(summary, "RB", 62.87)).toBe("fits");
    expect(getAffordability(summary, "RB", 62.88)).toBe("tight");
    expect(getAffordability(summary, "RB", 70.92)).toBe("tight");
    expect(getAffordability(summary, "RB", 70.93)).toBe("over");
  });

  it("can't add anyone to a full roster", () => {
    const full = getCapSummary(
      Array.from({ length: 16 }, () => ({ position: "RB", salary: 1 })),
      0,
    );

    expect(getAffordability(full, "QB", 0)).toBe("over");
  });
});
