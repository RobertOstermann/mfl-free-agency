import { randomInt } from "node:crypto";
import { EventEmitter } from "node:events";

import { loadAuction, saveAuction } from "@/server/auction/storage";
import { getLiveSeason, getSeason, getSeasonYear } from "@/server/season";
import { prepareVoice } from "@/server/voice/voice";
import {
  addToFeed,
  applyAction,
  AuctionError,
  createAuction,
  getFreeAgents,
} from "@/shared/auction/engine";
import type { AuctionAction, AuctionState } from "@/shared/auction/types";

const UNDO_LIMIT = 50;

type Store = {
  state: AuctionState | null;
  loading: Promise<AuctionState> | null;
  /** Earlier states, for the commissioner's undo */
  history: AuctionState[];
  /** Changes are made one at a time */
  queue: Promise<unknown>;
  /** Open connections by team; `""` for people who aren't signed in */
  online: Map<string, number>;
  emitter: EventEmitter;
};

// Kept on `globalThis` because the dev server evaluates this module again
// after every edit, which would otherwise lose the auction and its listeners
const holder = globalThis as typeof globalThis & { auctionStore?: Store };
const store = (holder.auctionStore ??= {
  state: null,
  loading: null,
  history: [],
  queue: Promise.resolve(),
  online: new Map(),
  emitter: new EventEmitter().setMaxListeners(0),
});

export const auctionEmitter = store.emitter;

/** Send the auction to everyone again. */
export const notify = () => store.emitter.emit("change");

/**
 * The auction as it is now.
 *
 * Fails when the saved auction can't be read, rather than starting an empty one
 * that would be saved over it. The next request tries again.
 */
export async function getAuction(): Promise<AuctionState> {
  if (store.state) return store.state;

  store.loading ??= loadAuction(getSeasonYear())
    .then((saved) => (store.state = { ...createAuction(), ...saved }))
    .finally(() => (store.loading = null));

  return store.loading;
}

/** Save the next state, then show it to everyone. */
function change(getNext: (state: AuctionState) => Promise<AuctionState>) {
  const result = store.queue.then(async () => {
    const state = await getAuction();
    const next = await getNext(state);
    if (next === state) return;
    await saveAuction(getSeasonYear(), next);
    store.state = next;
    notify();
  });
  store.queue = result.catch(() => undefined);

  return result;
}

/** Do something with the auction while nothing in it can change. */
export const holdAuction = (run: (state: AuctionState) => Promise<void>) =>
  change(async (state) => {
    await run(state);

    return state;
  });

export const act = (action: AuctionAction) =>
  change(async (state) => {
    const season = await getLiveSeason();
    const next = applyAction(
      season,
      state,
      action,
      Date.now(),
      () => randomInt(2 ** 32) / 2 ** 32,
    );
    if (next === state) return state;
    if (next.stage === "reveal") {
      prepareVoice(getFreeAgents(season, next).map(({ name }) => name));
    }
    if (action.type === "enter" || action.type === "lock") {
      const { teamId } = action;
      // Taking back the commissioner's move shouldn't take back a team's picks
      store.history = store.history.map((earlier) => ({
        ...earlier,
        entries: { ...earlier.entries, [teamId]: next.entries[teamId] ?? [] },
        locked: [
          ...earlier.locked.filter((id) => id !== teamId),
          ...next.locked.filter((id) => id === teamId),
        ],
      }));
    } else store.history = [...store.history, state].slice(-UNDO_LIMIT);

    return next;
  });

/** Take back the last action. Teams' picks and the chat stay as they are. */
export const undo = () =>
  change((state) => {
    const previous = store.history.at(-1);
    if (!previous) throw new AuctionError("There is nothing to undo");
    store.history = store.history.slice(0, -1);

    return Promise.resolve(
      addToFeed(
        { ...previous, feed: state.feed },
        {
          from: null,
          to: null,
          text: "The commissioner took back the last move",
          at: Date.now(),
        },
      ),
    );
  });

export const say = (from: string, to: string | null, text: string) =>
  change((state) =>
    Promise.resolve(addToFeed(state, { from, to, text, at: Date.now() })),
  );

/**
 * Empty the chat for everyone, private messages too. Undo doesn't bring it
 * back.
 */
export const clearChat = () =>
  change((state) => Promise.resolve({ ...state, feed: [] }));

/** Count a connection as online until the returned function is called. */
export function connect(teamId: string | null) {
  const key = teamId ?? "";
  store.online.set(key, (store.online.get(key) ?? 0) + 1);
  notify();

  return () => {
    const count = (store.online.get(key) ?? 1) - 1;
    if (count > 0) store.online.set(key, count);
    else store.online.delete(key);
    notify();
  };
}

export type Viewer = { teamId: string | null; isCommissioner: boolean };

/**
 * What one person sees. Kept from them: other teams' private messages, and,
 * until the order is revealed, the order and what other teams picked, even how
 * many players. They only see which teams are locked in.
 */
export async function getSnapshot({ teamId, isCommissioner }: Viewer) {
  const { feed, entries, order, ...state } = await getAuction();
  const { updatedAt, changedAt } = await getSeason();
  const isRevealed = state.stage === "auction" || state.revealAt !== null;

  return {
    ...state,
    order: isRevealed ? order : [],
    entries: isRevealed ? entries : {},
    myEntries: (teamId && entries[teamId]) || [],
    feed: feed.filter(
      ({ from, to }) => to === null || to === teamId || from === teamId,
    ),
    online: [...store.online.keys()].filter(Boolean),
    canUndo: isCommissioner && store.history.length > 0,
    /** Changes when the players are updated, so browsers load them again */
    seasonUpdatedAt: changedAt ?? updatedAt,
    /** To correct the browser's clock, so the reveal plays in step */
    serverTime: Date.now(),
  };
}

export type AuctionSnapshot = Awaited<ReturnType<typeof getSnapshot>>;
