import type {
  AuctionAction,
  AuctionState,
  Bid,
  FeedEntry,
  Signing,
} from "@/shared/auction/types";
import { BID_STEP, ENTRIES_PER_TEAM, roundMoney } from "@/shared/league";
import type { Candidate, Season } from "@/shared/season";

const FEED_LIMIT = 300;

/** A move the rules don't allow. The message is shown to the person. */
export class AuctionError extends Error {}

export function createAuction(): AuctionState {
  return {
    stage: "entry",
    entries: {},
    locked: [],
    rights: {},
    order: [],
    revealAt: null,
    playerIndex: 0,
    phase: "ready",
    bids: [],
    optedOut: [],
    call: 0,
    signings: {},
    feed: [],
  };
}

/** Time between pressing play and the reveal, for everyone to hear about it */
const REVEAL_DELAY = 5000;

/** A player, with the team that holds the matching rights now. */
export function getPlayer(
  season: Season,
  rights: AuctionState["rights"],
  id: string | undefined,
): Candidate | undefined {
  const player = season.candidates.find((candidate) => candidate.id === id);
  if (!player) return undefined;

  return { ...player, rightsTeamId: rights[player.id] ?? player.rightsTeamId };
}

/** The players up for auction, in order. */
export function getFreeAgents(
  season: Season,
  { order, rights }: Pick<AuctionState, "order" | "rights">,
): Candidate[] {
  return order.flatMap((id) => getPlayer(season, rights, id) ?? []);
}

/** Every player some team picked, once each. */
export function getEnteredIds(entries: AuctionState["entries"]) {
  return [...new Set(Object.values(entries).flat())];
}

/** Put a list in random order (Fisher–Yates). */
function shuffle<TItem>(items: TItem[], random: () => number) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!];
  }

  return result;
}

const hasSamePlayers = (a: string[], b: string[]) =>
  a.length === b.length && new Set([...a, ...b]).size === a.length;

/** The high bid, or `null` while the rights holder still has the player. */
export function getHighBid(state: Pick<AuctionState, "bids">): Bid | null {
  return state.bids.at(-1) ?? null;
}

/** The current price: the high bid, or the player's salary before any. */
export function getPrice(state: Pick<AuctionState, "bids">, player: Candidate) {
  return getHighBid(state)?.amount ?? player.salary;
}

/**
 * The least the next bid can be: the first multiple of `BID_STEP` that beats
 * the price. A player who made $11.12 opens at $11.50, then $12.00.
 */
export function getMinimumBid(
  state: Pick<AuctionState, "bids">,
  player: Candidate,
) {
  const steps = getPrice(state, player) / BID_STEP;
  const next = getHighBid(state) ? Math.floor(steps) + 1 : Math.ceil(steps);

  return next * BID_STEP;
}

/**
 * Whether an amount beats the current price. The first bid can equal the
 * player's salary; every bid after that has to be higher.
 */
export function isValidBid(
  state: AuctionState,
  player: Candidate,
  amount: number,
) {
  const price = getPrice(state, player);

  return getHighBid(state) ? amount > price : amount >= price;
}

export function addToFeed(
  state: AuctionState,
  entry: Omit<FeedEntry, "id">,
): AuctionState {
  return {
    ...state,
    feed: [...state.feed, { ...entry, id: crypto.randomUUID() }].slice(
      -FEED_LIMIT,
    ),
  };
}

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new AuctionError(message);
}

/** Whether nothing has happened yet in a player's own auction. */
const isUntouched = (state: AuctionState, id: string) =>
  !state.signings[id] &&
  (state.order[state.playerIndex] !== id || state.phase === "ready");

/** Bidding starts at the salary, so it can't change once that has begun. */
export function checkSalaryChange(state: AuctionState, player: Candidate) {
  check(
    isUntouched(state, player.id),
    `Reset ${player.name}'s auction before changing the salary`,
  );
}

/** Only players the commissioner added can be removed, and only unpicked. */
export function checkRemoval(state: AuctionState, player: Candidate) {
  check(
    player.isAdded === true,
    `${player.name}'s contract ended, so the player stays eligible`,
  );
  check(
    !getEnteredIds(state.entries).includes(player.id) &&
      !state.order.includes(player.id) &&
      !state.signings[player.id],
    `${player.name} has been picked, so can't be removed`,
  );
}

const formatMoney = (amount: number) => `$${amount.toFixed(2)}`;

const checkBidStep = (amount: number) =>
  check(
    Number.isInteger(amount / BID_STEP),
    `Bids go up in steps of ${formatMoney(BID_STEP)}`,
  );

/**
 * Apply one action and return the new state. Never changes the state it is
 * given.
 *
 * @param season - The players and teams.
 * @param state - The auction so far.
 * @param action - What someone did.
 * @param now - The time, in milliseconds.
 * @param random - Draws the order: a number from 0 up to 1.
 * @throws {AuctionError} When the rules don't allow the action.
 */
export function applyAction(
  season: Season,
  state: AuctionState,
  action: AuctionAction,
  now: number,
  random: () => number = Math.random,
): AuctionState {
  const teamName = (id: string) =>
    season.franchises.find((franchise) => franchise.id === id)?.name ?? id;
  const announce = (next: AuctionState, text: string) =>
    addToFeed(next, { from: null, to: null, text, at: now });

  if ("teamId" in action) {
    check(
      season.franchises.some(({ id }) => id === action.teamId),
      "There is no such team",
    );
  }

  const hasSignings = Object.keys(state.signings).length > 0;
  /** Nothing on the current player */
  const cleared: Pick<AuctionState, "phase" | "bids" | "optedOut" | "call"> = {
    phase: "ready",
    bids: [],
    optedOut: [],
    call: 0,
  };

  switch (action.type) {
    case "resetSeason":
      return createAuction();

    case "resetAuction":
      return announce(
        { ...state, ...cleared, signings: {}, playerIndex: 0 },
        "The auction was reset",
      );

    case "enter": {
      check(state.stage === "entry", "Picks are closed");
      check(
        !state.locked.includes(action.teamId),
        "These picks are locked in. Unlock them to make a change",
      );
      check(
        new Set(action.playerIds).size === action.playerIds.length &&
          action.playerIds.length <= ENTRIES_PER_TEAM,
        `Pick up to ${ENTRIES_PER_TEAM} different players`,
      );
      check(
        action.playerIds.every((id) => getPlayer(season, {}, id)),
        "That player isn't eligible for free agency",
      );

      return {
        ...state,
        entries: { ...state.entries, [action.teamId]: action.playerIds },
      };
    }

    case "lock": {
      check(state.stage === "entry", "Picks are closed");
      if (state.locked.includes(action.teamId) === action.isLocked) {
        return state;
      }

      return {
        ...state,
        locked: action.isLocked
          ? [...state.locked, action.teamId]
          : state.locked.filter((id) => id !== action.teamId),
      };
    }

    case "setStage": {
      if (action.stage === state.stage) return state;
      if (action.stage === "entry") {
        check(!hasSignings, "Reset the auction before reopening picks");

        return announce(
          {
            ...state,
            ...cleared,
            stage: "entry",
            order: [],
            revealAt: null,
            playerIndex: 0,
          },
          "Picks are open",
        );
      }
      const entered = getEnteredIds(state.entries);
      check(entered.length > 0, "No team has picked a player yet");
      const next: AuctionState = {
        ...state,
        stage: action.stage,
        order: hasSamePlayers(entered, state.order)
          ? state.order
          : shuffle(entered, random),
      };

      return announce(
        next,
        action.stage === "reveal"
          ? "Picks are closed. The order is about to be revealed"
          : "Free agency has started",
      );
    }

    case "shuffle":
    case "setOrder":
      check(
        state.stage === "reveal" && !hasSignings,
        "The order can only change before the auction",
      );
      if (action.type === "shuffle") {
        return {
          ...state,
          ...cleared,
          playerIndex: 0,
          revealAt: null,
          order: shuffle(state.order, random),
        };
      }
      check(
        hasSamePlayers(action.playerIds, state.order),
        "The order has to have the same players",
      );

      return {
        ...state,
        ...cleared,
        playerIndex: 0,
        revealAt: null,
        order: action.playerIds,
      };

    case "playReveal":
      check(state.stage === "reveal", "The order isn't being revealed yet");

      return { ...state, revealAt: now + REVEAL_DELAY };

    case "hideReveal":
      check(state.stage === "reveal", "The order isn't being revealed yet");

      return { ...state, revealAt: null };

    case "setRights": {
      const target = getPlayer(season, state.rights, action.playerId);
      check(target !== undefined, "There is no such player");
      check(
        isUntouched(state, target.id),
        `Reset ${target.name}'s auction before changing the rights`,
      );
      const rights = { ...state.rights };
      if (getPlayer(season, {}, target.id)?.rightsTeamId === action.teamId) {
        delete rights[target.id];
      } else rights[target.id] = action.teamId;

      return { ...state, rights };
    }
  }

  check(state.stage === "auction", "Free agency hasn't started");

  if (action.type === "goTo") {
    const next = getPlayer(season, state.rights, state.order[action.index]);
    check(next !== undefined, "There is no such player");

    return {
      ...state,
      playerIndex: action.index,
      phase: state.signings[next.id] ? "done" : "ready",
      bids: [],
      optedOut: [],
      call: 0,
    };
  }

  const player = getPlayer(
    season,
    state.rights,
    state.order[state.playerIndex],
  );
  check(player !== undefined, "There are no players to auction");

  const highBid = getHighBid(state);

  const sign = (signing: Omit<Signing, "at" | "bidderId">, text: string) =>
    announce(
      {
        ...state,
        phase: "done",
        call: 0,
        signings: {
          ...state.signings,
          [player.id]: {
            ...signing,
            bidderId: highBid?.teamId ?? null,
            at: now,
          },
        },
      },
      text,
    );

  switch (action.type) {
    case "open":
      check(state.phase === "ready", "Bidding has already been opened");

      return announce(
        { ...state, phase: "bidding" },
        `Bidding is open on ${player.name} at ${formatMoney(player.salary)}`,
      );

    case "bid": {
      check(state.phase === "bidding", "Bidding is closed");
      check(
        action.teamId !== player.rightsTeamId,
        "You hold this player's rights: you can match the winning bid",
      );
      check(action.teamId !== highBid?.teamId, "You already have the high bid");
      check(
        !state.optedOut.includes(action.teamId),
        "You are out on this player. Get back in to bid",
      );
      const amount = roundMoney(action.amount);
      check(
        isValidBid(state, player, amount),
        `The bid is already ${formatMoney(getPrice(state, player))}`,
      );
      checkBidStep(amount);

      return {
        ...state,
        call: 0,
        bids: [
          ...state.bids,
          { teamId: action.teamId, amount, years: null, at: now },
        ],
      };
    }

    case "optOut":
      check(state.phase === "bidding", "Bidding is closed");
      check(
        action.teamId !== highBid?.teamId,
        "You have the high bid, so you can't get out",
      );
      if (state.optedOut.includes(action.teamId)) return state;

      return { ...state, optedOut: [...state.optedOut, action.teamId] };

    case "optIn":
      return {
        ...state,
        optedOut: state.optedOut.filter((id) => id !== action.teamId),
      };

    case "call":
      check(state.phase === "bidding", "Bidding is closed");

      return { ...state, call: action.count };

    case "sold":
      check(state.phase === "bidding", "Bidding is closed");

      return announce(
        { ...state, call: 0, phase: highBid ? "finalBid" : "matching" },
        highBid
          ? `Sold! ${teamName(highBid.teamId)} has the high bid on ${player.name} at ${formatMoney(highBid.amount)}`
          : `No bids on ${player.name}. ${teamName(player.rightsTeamId)} can sign at ${formatMoney(player.salary)}`,
      );

    case "finalBid": {
      check(
        state.phase === "finalBid" && highBid !== null,
        "There is no final bid to make",
      );
      check(
        action.teamId === highBid.teamId,
        "Only the high bidder makes the final bid",
      );
      const amount = roundMoney(action.amount);
      check(
        amount >= highBid.amount,
        `The final bid must be at least ${formatMoney(highBid.amount)}`,
      );
      checkBidStep(amount);

      return announce(
        {
          ...state,
          phase: "matching",
          bids: [
            ...state.bids,
            { teamId: action.teamId, amount, years: action.years, at: now },
          ],
        },
        `${teamName(action.teamId)} offers ${player.name} ${formatMoney(amount)} for ${action.years} years. ${teamName(player.rightsTeamId)} can match`,
      );
    }

    case "match": {
      check(state.phase === "matching", "There is nothing to match");
      check(
        action.teamId === player.rightsTeamId,
        "Only the team with the player's rights can match",
      );
      const minimumYears = highBid?.years ?? 2;
      check(
        action.years >= minimumYears,
        `Matching takes at least ${minimumYears} years`,
      );
      const salary = getPrice(state, player);

      return sign(
        { teamId: action.teamId, salary, years: action.years, kept: true },
        `${teamName(action.teamId)} keeps ${player.name}: ${formatMoney(salary)} for ${action.years} years`,
      );
    }

    case "decline":
      check(state.phase === "matching", "There is nothing to decline");
      check(
        action.teamId === player.rightsTeamId,
        "Only the team with the player's rights can decline",
      );

      return highBid
        ? sign(
            {
              teamId: highBid.teamId,
              salary: highBid.amount,
              years: highBid.years,
              kept: false,
            },
            `${player.name} signs with ${teamName(highBid.teamId)}: ${formatMoney(highBid.amount)} for ${highBid.years} years`,
          )
        : sign(
            {
              teamId: null,
              salary: player.salary,
              years: null,
              kept: false,
            },
            `${player.name} goes unsigned and heads to the draft`,
          );

    case "resetPlayer": {
      const signings = { ...state.signings };
      delete signings[player.id];

      return announce(
        {
          ...state,
          signings,
          ...cleared,
        },
        `${player.name}'s auction was reset`,
      );
    }
  }
}
