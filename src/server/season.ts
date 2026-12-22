import {
  isStorageConfigured,
  loadAuction,
  loadPlayers,
  savePlayers,
} from "@/server/auction/storage";
import { cached, DAY, getCached, MINUTE, setCached } from "@/server/cache";
import { getMflTeams } from "@/server/mfl/data";
import { readSeasonFromMfl } from "@/server/mfl/season";
import type { Season } from "@/shared/season";

const JUNE = 5;

/**
 * The season free agency is for: `SEASON`, or this year's from June on, when
 * leagues are set up again.
 */
export function getSeasonYear() {
  if (process.env.SEASON) return Number(process.env.SEASON);
  const now = new Date();

  return now.getFullYear() - (now.getMonth() < JUNE ? 1 : 0);
}

const getKey = (year: number) => `season-${year}`;
/** Read again now and then, as another server can save to the database too */
const getLifetime = () => (isStorageConfigured() ? MINUTE : DAY);

/**
 * The season's teams and players, from the database. The first time, they are
 * read from MFL and saved, so they don't change during free agency.
 */
export function getSeason(): Promise<Season> {
  const year = getSeasonYear();

  return cached(
    getKey(year),
    getLifetime(),
    async () => (await loadPlayers(year)) ?? readAndSave(),
  );
}

/** The season as last saved, or as in memory when there is no database. */
const getSaved = async (year: number) =>
  (await loadPlayers(year)) ?? getCached<Season>(getKey(year));

async function save(season: Season) {
  await savePlayers(season);
  setCached(getKey(season.year), getLifetime(), season);
}

async function readAndSave(): Promise<Season> {
  const year = getSeasonYear();
  const [previous, auction] = await Promise.all([
    getSaved(year),
    loadAuction(year),
  ]);
  const keepIds = new Set([
    ...Object.values(auction?.entries ?? {}).flat(),
    ...(auction?.order ?? []),
    ...Object.keys(auction?.signings ?? {}),
  ]);
  const season = await readSeasonFromMfl(year, { previous, keepIds });
  await save(season);

  return season;
}

// Changes are made one at a time, so none is saved over another
let queue: Promise<unknown> = Promise.resolve();
function enqueue<TResult>(run: () => Promise<TResult>) {
  const result = queue.then(run);
  queue = result.catch(() => undefined);

  return result;
}

/** Read the season from MFL again, and save it. */
export const updateSeason = () => enqueue(readAndSave);

/**
 * Change the saved season.
 *
 * @param run - Gets the season, and a function that saves the changed one.
 */
export const changeSeason = (
  run: (season: Season, save: (next: Season) => Promise<void>) => Promise<void>,
) =>
  enqueue(async () => {
    const season = (await getSaved(getSeasonYear())) ?? (await getSeason());
    await run(season, (next) => save({ ...next, changedAt: Date.now() }));
  });

/**
 * The season with each team's current name and icon from MFL. The saved ones
 * are used when MFL can't be reached.
 */
export async function getLiveSeason(): Promise<Season> {
  const season = await getSeason();
  const teams = await getMflTeams(season.year).catch(() => []);
  const byId = new Map(teams.map((team) => [team.id, team]));

  return {
    ...season,
    franchises: season.franchises.map((franchise) => {
      const team = byId.get(franchise.id);
      if (!team) return franchise;

      return {
        ...franchise,
        name: team.name,
        logo: team.logo ?? franchise.logo,
      };
    }),
  };
}
