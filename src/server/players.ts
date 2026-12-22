import { act, getAuction, holdAuction, notify } from "@/server/auction/store";
import { getMflPlayers } from "@/server/mfl/data";
import type { AddedPlayer } from "@/server/mfl/season";
import { readSeasonFromMfl } from "@/server/mfl/season";
import { changeSeason, getSeason } from "@/server/season";
import {
  AuctionError,
  checkRemoval,
  checkSalaryChange,
} from "@/shared/auction/engine";
import { applyEdit, getEditable, revertEdit } from "@/shared/edits";
import type { CandidateEdit, Season } from "@/shared/season";
import { POSITIONS } from "@/shared/season";

const MATCHES = 6;

function findCandidate(season: Season, id: string) {
  const player = season.candidates.find((candidate) => candidate.id === id);
  if (!player) throw new AuctionError("There is no such player");

  return player;
}

/** Find players who aren't eligible, by name, with the team that has them. */
export async function findOtherPlayers(search: string) {
  const { year, candidates, franchises } = await getSeason();
  const eligible = new Set(candidates.map(({ id }) => id));
  const positions = new Set<string>(POSITIONS);
  const query = search.toLowerCase();

  return (await getMflPlayers(year))
    .filter(
      ({ id, name, position }) =>
        positions.has(position) &&
        !eligible.has(id) &&
        name.toLowerCase().includes(query),
    )
    .slice(0, MATCHES)
    .map(({ id, name, position, nflTeam }) => ({
      id,
      name,
      position,
      nflTeam,
      teamId:
        franchises.find(({ roster }) => roster.some((kept) => kept.id === id))
          ?.id ?? null,
    }));
}

/** Make a player eligible whose contract didn't end. Reads stats from MFL. */
export async function addPlayer(added: AddedPlayer) {
  const { id, teamId } = added;
  await changeSeason(async (season, save) => {
    if (season.candidates.some((player) => player.id === id)) {
      throw new AuctionError("That player is already eligible");
    }
    if (!season.franchises.some((team) => team.id === teamId)) {
      throw new AuctionError("There is no such team");
    }
    const fresh = await readSeasonFromMfl(season.year, {
      previous: season,
      keepIds: new Set(),
      added: [added],
    });
    const player = findCandidate(fresh, id);
    // Only this player changes. Up for auction, so no longer on a roster
    const keptBy = season.franchises.flatMap((team) =>
      team.roster
        .filter((kept) => kept.id === id)
        .map((kept) => ({ teamId: team.id, player: kept })),
    )[0];
    await save({
      ...season,
      franchises: season.franchises.map((team) => ({
        ...team,
        roster: team.roster.filter((kept) => kept.id !== id),
      })),
      candidates: [
        ...season.candidates,
        { ...player, ...(keptBy && { keptBy }) },
      ],
    });
  });
  // Rights changed before the player was last removed would still count
  if ((await getAuction()).rights[id]) {
    await act({ type: "setRights", playerId: id, teamId });
  }
  notify();
}

/** Correct a player, until the next update from MFL. */
export async function editPlayer(id: string, edit: CandidateEdit) {
  await changeSeason((season, save) =>
    holdAuction(async (state) => {
      const player = findCandidate(season, id);
      if (edit.salary !== player.salary) checkSalaryChange(state, player);
      await save({
        ...season,
        candidates: season.candidates.map((candidate) =>
          candidate.id === id ? applyEdit(candidate, edit) : candidate,
        ),
      });
    }),
  );
  notify();
}

/** What MFL has for a player. Only read again if an edit didn't keep it. */
async function getOriginal(season: Season, id: string) {
  const player = findCandidate(season, id);
  if (!player.isEdited) return getEditable(player);
  if (player.original) return player.original;

  const { candidates } = await readSeasonFromMfl(season.year, {
    previous: season,
    keepIds: new Set(),
  });
  const fresh = candidates.find((candidate) => candidate.id === id);
  // Still edited when MFL doesn't have the player, so the saved one was kept
  if (!fresh || fresh.isEdited) {
    throw new AuctionError(`MFL no longer lists ${player.name}`);
  }

  return getEditable(fresh);
}

/** Undo the commissioner's edits to a player, and give back the rights. */
export async function revertPlayer(id: string) {
  const { rightsTeamId } = findCandidate(await getSeason(), id);
  if ((await getAuction()).rights[id]) {
    await act({ type: "setRights", playerId: id, teamId: rightsTeamId });
  }
  await changeSeason(async (season, save) => {
    const original = await getOriginal(season, id);
    await holdAuction(async (state) => {
      const player = findCandidate(season, id);
      if (original.salary !== player.salary) checkSalaryChange(state, player);
      await save({
        ...season,
        candidates: season.candidates.map((candidate) =>
          candidate.id === id ? revertEdit(candidate, original) : candidate,
        ),
      });
    });
  });
  notify();
}

/** Take back adding a player. */
export async function removePlayer(id: string) {
  await changeSeason((season, save) =>
    holdAuction(async (state) => {
      const player = findCandidate(season, id);
      checkRemoval(state, player);
      const { keptBy } = player;
      await save({
        ...season,
        franchises: season.franchises.map((team) =>
          team.id === keptBy?.teamId
            ? {
                ...team,
                roster: [...team.roster, keptBy.player].sort(
                  (a, b) => b.salary - a.salary,
                ),
              }
            : team,
        ),
        candidates: season.candidates.filter((other) => other.id !== id),
      });
    }),
  );
  notify();
}
