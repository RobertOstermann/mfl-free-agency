import { describe, expect, it } from "vitest";

import {
  applyAction,
  checkRemoval,
  checkSalaryChange,
  createAuction,
  getMinimumBid,
  getPlayer,
} from "@/shared/auction/engine";
import type { AuctionAction, AuctionState } from "@/shared/auction/types";
import type { Candidate, Season } from "@/shared/season";

const HOLDER = "0001";
const BIDDER = "0002";
const OTHER = "0003";

const candidate = (id: string): Candidate => ({
  id,
  name: `Player ${id}`,
  position: "WR",
  nflTeam: "CIN",
  salary: 14.5,
  rightsTeamId: HOLDER,
  rank: 4,
  average: 16.7,
  age: 26,
  espnId: null,
});

const season: Season = {
  year: 2026,
  updatedAt: 0,
  franchises: [HOLDER, BIDDER, OTHER].map((id) => ({
    id,
    name: `Team ${id}`,
    logo: null,
    adjustments: 0,
    roster: [],
  })),
  candidates: [candidate("10001"), candidate("10002"), candidate("10003")],
};

const runFrom = (start: AuctionState, ...actions: AuctionAction[]) =>
  actions.reduce(
    // 0.99 leaves a shuffled list as it was
    (state, action, index) =>
      applyAction(season, state, action, index, () => 0.99),
    start,
  );

const enter = (teamId: string, ...playerIds: string[]) =>
  ({ type: "enter", teamId, playerIds }) as const;
const setStage = (stage: AuctionState["stage"]) =>
  ({ type: "setStage", stage }) as const;

/** Run actions in order in an auction of players 10001 and 10002. */
const run = (...actions: AuctionAction[]) =>
  runFrom(
    createAuction(),
    enter(BIDDER, "10001", "10002"),
    setStage("auction"),
    ...actions,
  );

const open = { type: "open" } as const;
const sold = { type: "sold" } as const;
const bid = (teamId: string, amount: number) =>
  ({ type: "bid", teamId, amount }) as const;

describe("bidding", () => {
  it("takes no bids until bidding is open", () => {
    expect(() => run(bid(BIDDER, 20))).toThrow("Bidding is closed");
  });

  it("lets the first bid equal the salary, and later bids must beat it", () => {
    const state = run(open, bid(BIDDER, 14.5));

    expect(state.bids).toHaveLength(1);
    expect(() => applyAction(season, state, bid(OTHER, 14.5), 0)).toThrow(
      "already $14.50",
    );
    expect(() => run(open, bid(BIDDER, 14.49))).toThrow();
  });

  it("takes bids in steps of 50 cents, whatever the salary", () => {
    const player = { ...candidate("10001"), salary: 11.12 };
    const oddSeason = { ...season, candidates: [player] };
    const act = (state: AuctionState, action: AuctionAction) =>
      applyAction(oddSeason, state, action, 0);
    const opened = [enter(BIDDER, "10001"), setStage("auction"), open].reduce(
      act,
      createAuction(),
    );

    expect(getMinimumBid(opened, player)).toBe(11.5);
    expect(() => act(opened, bid(BIDDER, 11.12))).toThrow("steps of $0.50");
    expect(() => act(opened, bid(BIDDER, 11.75))).toThrow("steps of $0.50");

    const state = act(opened, bid(BIDDER, 11.5));

    expect(getMinimumBid(state, player)).toBe(12);
    expect(() =>
      act(act(state, sold), {
        type: "finalBid",
        teamId: BIDDER,
        amount: 12.25,
        years: 2,
      }),
    ).toThrow("steps of $0.50");
  });

  it("opens at the salary when that is already a step", () => {
    expect(getMinimumBid(run(open), candidate("10001"))).toBe(14.5);
  });

  it("refuses the rights holder, the high bidder and teams that are out", () => {
    expect(() => run(open, bid(HOLDER, 20))).toThrow("rights");
    expect(() => run(open, bid(BIDDER, 20), bid(BIDDER, 21))).toThrow(
      "already have the high bid",
    );
    expect(() =>
      run(open, { type: "optOut", teamId: BIDDER }, bid(BIDDER, 20)),
    ).toThrow("out on this player");
    expect(() =>
      run(open, bid(BIDDER, 20), { type: "optOut", teamId: BIDDER }),
    ).toThrow("can't get out");
  });

  it("starts the call over when a bid comes in", () => {
    const state = run(open, { type: "call", count: 2 }, bid(BIDDER, 20));

    expect(state.call).toBe(0);
  });

  it("doesn't change the state it is given", () => {
    const state = run(open);
    const copy = structuredClone(state);
    applyAction(season, state, bid(BIDDER, 20), 0);

    expect(state).toEqual(copy);
  });
});

describe("signing", () => {
  const offer = [
    open,
    bid(BIDDER, 20),
    sold,
    { type: "finalBid", teamId: BIDDER, amount: 25, years: 3 },
  ] as const;

  it("signs the bidder at the final offer when the holder declines", () => {
    const state = run(...offer, { type: "decline", teamId: HOLDER });

    expect(state.phase).toBe("done");
    expect(state.signings["10001"]).toMatchObject({
      teamId: BIDDER,
      salary: 25,
      years: 3,
      kept: false,
    });
  });

  it("lets the holder match for at least as many years", () => {
    expect(() =>
      run(...offer, { type: "match", teamId: HOLDER, years: 2 }),
    ).toThrow("at least 3 years");

    const state = run(...offer, { type: "match", teamId: HOLDER, years: 4 });
    expect(state.signings["10001"]).toMatchObject({
      teamId: HOLDER,
      salary: 25,
      years: 4,
      kept: true,
      bidderId: BIDDER,
    });
  });

  it("refuses a final bid below the high bid, or from another team", () => {
    const before = [open, bid(BIDDER, 20), sold] as const;

    expect(() =>
      run(...before, {
        type: "finalBid",
        teamId: BIDDER,
        amount: 19,
        years: 2,
      }),
    ).toThrow("at least $20.00");
    expect(() =>
      run(...before, { type: "finalBid", teamId: OTHER, amount: 30, years: 2 }),
    ).toThrow("Only the high bidder");
  });

  it("offers the player to the holder at their salary when nobody bids", () => {
    const kept = run(open, sold, { type: "match", teamId: HOLDER, years: 2 });
    expect(kept.signings["10001"]).toMatchObject({
      teamId: HOLDER,
      salary: 14.5,
      years: 2,
    });

    const released = run(open, sold, { type: "decline", teamId: HOLDER });
    expect(released.signings["10001"]?.teamId).toBeNull();
  });
});

describe("moving between players", () => {
  it("clears bids and teams that are out, and keeps signings", () => {
    const state = run(
      open,
      { type: "optOut", teamId: OTHER },
      sold,
      { type: "match", teamId: HOLDER, years: 2 },
      { type: "goTo", index: 1 },
    );

    expect(state).toMatchObject({ phase: "ready", bids: [], optedOut: [] });
    expect(Object.keys(state.signings)).toEqual(["10001"]);
    expect(
      applyAction(season, state, { type: "goTo", index: 0 }, 0).phase,
    ).toBe("done");
    expect(() =>
      applyAction(season, state, { type: "goTo", index: 2 }, 0),
    ).toThrow();
  });

  it("forgets the signing when the player is reset", () => {
    const state = run(
      open,
      sold,
      { type: "decline", teamId: HOLDER },
      { type: "resetPlayer" },
    );

    expect(state.phase).toBe("ready");
    expect(state.signings).toEqual({});
  });
});

describe("picks", () => {
  it("takes two players per team, and the same player from two teams", () => {
    const state = runFrom(
      createAuction(),
      enter(BIDDER, "10003", "10001"),
      enter(OTHER, "10001"),
      setStage("reveal"),
    );

    expect(state.order).toEqual(["10003", "10001"]);
  });

  it("lets a team pick one player, or none", () => {
    const state = runFrom(
      createAuction(),
      enter(BIDDER, "10003"),
      enter(OTHER, "10001"),
      enter(OTHER),
      setStage("reveal"),
    );

    expect(state.order).toEqual(["10003"]);
  });

  it("keeps locked picks, even none, until they are unlocked", () => {
    const lock = (isLocked: boolean) =>
      ({ type: "lock", teamId: BIDDER, isLocked }) as const;
    const locked = runFrom(createAuction(), lock(true));

    expect(locked.locked).toEqual([BIDDER]);
    expect(() => runFrom(locked, enter(BIDDER, "10001"))).toThrow("locked in");
    expect(
      runFrom(locked, lock(false), enter(BIDDER, "10001")).entries,
    ).toEqual({ [BIDDER]: ["10001"] });
    expect(() => run(lock(true))).toThrow("closed");
  });

  it("replaces a team's earlier picks", () => {
    const state = runFrom(
      createAuction(),
      enter(BIDDER, "10003"),
      enter(BIDDER, "10001"),
    );

    expect(state.entries).toEqual({ [BIDDER]: ["10001"] });
  });

  it("refuses unknown players, the same player twice, and late picks", () => {
    const start = createAuction();

    expect(() => runFrom(start, enter(BIDDER, "99999"))).toThrow("eligible");
    expect(() => runFrom(start, enter(BIDDER, "10001", "10001"))).toThrow(
      "different players",
    );
    expect(() => runFrom(start, setStage("reveal"))).toThrow("No team");
    expect(() => run(enter(BIDDER, "10001"))).toThrow("closed");
  });
});

describe("the order", () => {
  const revealing = runFrom(
    createAuction(),
    enter(BIDDER, "10001", "10002"),
    enter(OTHER, "10003"),
    setStage("reveal"),
  );

  it("is drawn at random and has every player once", () => {
    const state = applyAction(
      season,
      revealing,
      { type: "shuffle" },
      0,
      () => 0,
    );

    expect(state.order).toEqual(["10002", "10003", "10001"]);
  });

  it("is kept when the auction starts", () => {
    const playerIds = ["10003", "10001", "10002"];
    const state = runFrom(
      revealing,
      { type: "setOrder", playerIds },
      { type: "playReveal" },
      setStage("auction"),
    );

    expect(state.order).toEqual(playerIds);
    expect(state.revealAt).toBe(5001);
    expect(() =>
      runFrom(revealing, { type: "setOrder", playerIds: ["10001"] }),
    ).toThrow("same players");
  });

  it("hides again when it changes", () => {
    const state = runFrom(
      revealing,
      { type: "playReveal" },
      { type: "shuffle" },
    );

    expect(state.revealAt).toBeNull();
  });
});

describe("matching rights", () => {
  const setRights = (teamId: string) =>
    ({ type: "setRights", playerId: "10001", teamId }) as const;

  it("can be given to another team, and back", () => {
    const state = run(setRights(OTHER), open, sold);

    expect(getPlayer(season, state.rights, "10001")?.rightsTeamId).toBe(OTHER);
    expect(() => runFrom(state, { type: "decline", teamId: HOLDER })).toThrow(
      "Only the team",
    );
    expect(run(setRights(OTHER), setRights(HOLDER)).rights).toEqual({});
  });

  it("can't change once bidding has started on the player", () => {
    expect(() => run(open, setRights(OTHER))).toThrow("Reset");
  });
});

describe("changing players", () => {
  it("can't change the salary once bidding has started on the player", () => {
    const player = candidate("10001");

    expect(() => checkSalaryChange(run(), player)).not.toThrow();
    expect(() => checkSalaryChange(run(open), player)).toThrow("Reset");
  });

  it("only removes added players no team picked", () => {
    const added = { ...candidate("10003"), isAdded: true };

    expect(() => checkRemoval(run(), added)).not.toThrow();
    expect(() => checkRemoval(run(), candidate("10003"))).toThrow("eligible");
    expect(() =>
      checkRemoval(run(), { ...candidate("10001"), isAdded: true }),
    ).toThrow("picked");
  });
});
