import { z } from "zod";

import { ENTRIES_PER_TEAM } from "@/shared/league";

const teamId = z.string().regex(/^\d{4}$/);
const amount = z.number().positive().max(1000);
const years = z.union([z.literal(2), z.literal(3), z.literal(4)]);

const playerId = z.string().regex(/^\d{4,}$/);

/**
 * What a team can do. The server fills in the team from the MFL sign-in; only
 * the commissioner can name another one.
 */
export const teamActionSchema = z.discriminatedUnion("type", [
  /** Enter players into free agency, in place of the team's earlier picks */
  z.object({
    type: z.literal("enter"),
    teamId,
    playerIds: z.array(playerId).max(ENTRIES_PER_TEAM),
  }),
  /** Say the team is done picking, even with no players, or keep picking */
  z.object({ type: z.literal("lock"), teamId, isLocked: z.boolean() }),
  z.object({ type: z.literal("bid"), teamId, amount }),
  z.object({ type: z.literal("optOut"), teamId }),
  z.object({ type: z.literal("optIn"), teamId }),
  /** The high bidder's last offer, once bidding is closed */
  z.object({ type: z.literal("finalBid"), teamId, amount, years }),
  /** The rights holder keeps the player */
  z.object({ type: z.literal("match"), teamId, years }),
  /** The rights holder lets the player go */
  z.object({ type: z.literal("decline"), teamId }),
]);

/** What only the commissioner can do */
export const commissionerActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("setStage"),
    stage: z.enum(["entry", "reveal", "auction"]),
  }),
  z.object({ type: z.literal("shuffle") }),
  /** Set the order by hand */
  z.object({ type: z.literal("setOrder"), playerIds: z.array(playerId) }),
  /** Play the reveal for everyone, at the same time */
  z.object({ type: z.literal("playReveal") }),
  /** Hide the order again */
  z.object({ type: z.literal("hideReveal") }),
  /** Give a player's matching rights to another team */
  z.object({ type: z.literal("setRights"), playerId, teamId }),
  z.object({ type: z.literal("goTo"), index: z.number().int().min(0) }),
  z.object({ type: z.literal("open") }),
  z.object({
    type: z.literal("call"),
    count: z.union([z.literal(1), z.literal(2)]),
  }),
  z.object({ type: z.literal("sold") }),
  z.object({ type: z.literal("resetPlayer") }),
  /** Undo every signing, keeping the players and their order */
  z.object({ type: z.literal("resetAuction") }),
  /** Start over from the teams' picks */
  z.object({ type: z.literal("resetSeason") }),
]);

export type TeamAction = z.infer<typeof teamActionSchema>;
export type CommissionerAction = z.infer<typeof commissionerActionSchema>;
export type AuctionAction = TeamAction | CommissionerAction;

/**
 * What the league is doing:
 *
 * - `entry`: teams pick the players that go into free agency
 * - `reveal`: the order is drawn and shown
 * - `auction`: players are auctioned, in order
 */
export type Stage = "entry" | "reveal" | "auction";

/**
 * Where the current player's auction is:
 *
 * - `ready`: on the stage, bidding not open yet
 * - `bidding`: teams are bidding
 * - `finalBid`: sold, and the high bidder is setting the final amount and years
 * - `matching`: the rights holder is deciding whether to keep the player
 * - `done`: signed, or released with no offers
 */
export type AuctionPhase =
  "ready" | "bidding" | "finalBid" | "matching" | "done";

export type Bid = {
  teamId: string;
  amount: number;
  /** Set on the final bid */
  years: number | null;
  at: number;
};

export type Signing = {
  /** `null` when nobody signed the player */
  teamId: string | null;
  salary: number;
  years: number | null;
  /** The rights holder kept the player */
  kept: boolean;
  /** The high bidder, when there was one */
  bidderId: string | null;
  at: number;
};

export type FeedEntry = {
  id: string;
  /** `null` for the auction's own announcements */
  from: string | null;
  /** `null` for everyone */
  to: string | null;
  text: string;
  at: number;
};

export type AuctionState = {
  stage: Stage;
  /** Picks by team id. Teams can pick the same player */
  entries: Record<string, string[]>;
  /** Teams that are done picking. Without picks, they chose to have none */
  locked: string[];
  /** Matching rights the commissioner changed: team ids by player id */
  rights: Record<string, string>;
  /** Player ids, in the order they are auctioned */
  order: string[];
  /** When the reveal plays, or `null` before that. In milliseconds */
  revealAt: number | null;
  /** Index into `order` */
  playerIndex: number;
  phase: AuctionPhase;
  /** Bids on the current player, oldest first */
  bids: Bid[];
  /** Teams that are out on the current player */
  optedOut: string[];
  /** Going once (1), going twice (2) */
  call: 0 | 1 | 2;
  /** By player id */
  signings: Record<string, Signing>;
  feed: FeedEntry[];
};
