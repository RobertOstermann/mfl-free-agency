import type { AuctionState } from "@/shared/auction/types";
import { ROSTER_SIZE, roundMoney, SALARY_CAP } from "@/shared/league";
import type { Season } from "@/shared/season";

/** What a replacement-level player costs in the draft */
export const REPLACEMENT_COST = 1.72;

/** The starters each team must have, with what a cheap one costs */
export const REQUIRED_POSITIONS = [
  { position: "QB", count: 1, cost: 5.93 },
  { position: "RB", count: 2, cost: 2.06 },
  { position: "WR", count: 2, cost: 3.35 },
  { position: "PK", count: 1, cost: 2.39 },
  { position: "Def", count: 1, cost: 5.5 },
] as const;

export type CapPlayer = { position: string; salary: number };

/** Sum up a team's cap: what is spent and what is left to spend. */
export function getCapSummary(players: CapPlayer[], adjustments: number) {
  const salaries = players.reduce((total, { salary }) => total + salary, 0);
  const spent = roundMoney(salaries + adjustments);
  const room = roundMoney(SALARY_CAP - spent);
  const openSpots = Math.max(ROSTER_SIZE - players.length, 0);

  const missing = REQUIRED_POSITIONS.flatMap(({ position, count, cost }) => {
    const have = players.filter((player) => player.position === position);

    return Array.from({ length: Math.max(count - have.length, 0) }, () => ({
      position,
      cost,
    }));
  });

  // The next signing takes one spot; the rest still have to be filled
  const spotsAfterNext = Math.max(openSpots - 1, 0);
  const maxBid = roundMoney(room - spotsAfterNext * REPLACEMENT_COST);

  // The same, but buying a cheap starter for each required position first
  const requiredCost = missing.reduce((total, { cost }) => total + cost, 0);
  const maxBidWithStarters = roundMoney(
    room -
      requiredCost -
      Math.max(spotsAfterNext - missing.length, 0) * REPLACEMENT_COST,
  );

  return {
    spent,
    room,
    openSpots,
    missing: missing.map(({ position }) => position),
    maxBid: openSpots ? Math.max(maxBid, 0) : 0,
    maxBidWithStarters: openSpots ? Math.max(maxBidWithStarters, 0) : 0,
  };
}

export type CapSummary = ReturnType<typeof getCapSummary>;

/**
 * The most a team can pay for a player at a position and still fill every
 * starting spot and the rest of its roster. A player at a position the team
 * still needs covers one of those spots.
 */
export function getMaxBidWithStarters(cap: CapSummary, position: string) {
  const needed = cap.missing.findIndex((missing) => missing === position);
  const starters = cap.missing.filter((_, index) => index !== needed);
  const benchSpots = cap.openSpots - 1 - starters.length;
  // Also covers a full roster
  if (benchSpots < 0) return 0;

  const starterCost = starters.reduce(
    (total, missing) =>
      total +
      (REQUIRED_POSITIONS.find((item) => item.position === missing)?.cost ?? 0),
    0,
  );

  return Math.max(
    roundMoney(cap.room - starterCost - benchSpots * REPLACEMENT_COST),
    0,
  );
}

/**
 * Whether a team can pay a price:
 *
 * - `fits`: yes, and it can still fill every starting spot
 * - `tight`: yes, but it can't cover its starting spots after that
 * - `over`: no
 */
export type Affordability = "fits" | "tight" | "over";

export function getAffordability(
  cap: CapSummary,
  position: string,
  price: number,
): Affordability {
  if (cap.openSpots === 0 || price > cap.maxBid) return "over";

  return price <= getMaxBidWithStarters(cap, position) ? "fits" : "tight";
}

/** Each team's roster going into the draft: kept players plus signings. */
export function getAuctionRosters(
  season: Season,
  signings: AuctionState["signings"],
) {
  return season.franchises.map((franchise) => {
    const signed = season.candidates.flatMap((player) => {
      const signing = signings[player.id];
      if (signing?.teamId !== franchise.id) return [];

      return [
        {
          id: player.id,
          name: player.name,
          position: player.position,
          salary: signing.salary,
          contractYear: season.year + (signing.years ?? 1) - 1,
          isNew: true,
        },
      ];
    });
    const players = [
      ...franchise.roster.map((player) => ({ ...player, isNew: false })),
      ...signed,
    ];

    return {
      franchise,
      players,
      cap: getCapSummary(players, franchise.adjustments),
    };
  });
}
