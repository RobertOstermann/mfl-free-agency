import { MflError } from "@/server/mfl/client";
import {
  getMflAdjustments,
  getMflPlayers,
  getMflTeams,
  readMflRosters,
  readMflScores,
} from "@/server/mfl/data";
import { MINIMUM_FREE_AGENT_SALARY, roundMoney } from "@/shared/league";
import type { Candidate, Season } from "@/shared/season";
import { POSITIONS, seasonSchema } from "@/shared/season";

const positions = new Set<string>(POSITIONS);

/** Someone the commissioner made eligible, with the team that gets the rights */
export type AddedPlayer = { id: string; teamId: string };

type SeasonOptions = {
  /** The season as it was, to keep players from */
  previous: Season | null;
  /** Players who stay even when MFL no longer lists them, such as picked ones */
  keepIds: Set<string>;
  added?: AddedPlayer[];
};

/** Age when the season starts, in September */
function getAge(year: number, birthdate: number | null) {
  if (birthdate === null) return null;
  const born = new Date(birthdate);
  const hadBirthday = born.getUTCMonth() < 8;

  return year - born.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

/**
 * Work out a season from MFL: who is eligible for free agency (contracts that
 * ended last season), what they did last season, and each team's kept players.
 *
 * It takes several requests, with the pause MFL asks for in between.
 */
export async function readSeasonFromMfl(
  year: number,
  options: SeasonOptions,
): Promise<Season> {
  try {
    return await readSeason(year, options);
  } catch (error) {
    if (error instanceof MflError) throw error;
    console.error(error);
    throw new MflError(`The ${year} season couldn't be read from MFL`);
  }
}

async function readSeason(
  year: number,
  { previous, keepIds, added = [] }: SeasonOptions,
) {
  const teams = await getMflTeams(year);
  const lastRosters = await readMflRosters(year - 1);
  const players = new Map((await getMflPlayers(year)).map((p) => [p.id, p]));
  const totals = await readMflScores(year - 1, "YTD");
  const averages = await readMflScores(year - 1, "AVG");
  // MFL has no rosters until the league is set up for the season
  const rosters = await readMflRosters(year).catch(() => []);
  const adjustments = await getMflAdjustments(year).catch(
    (): Record<string, number> => ({}),
  );

  /** Last season's players: who had them, and for how much */
  const lastSeason = new Map(
    lastRosters.flatMap((roster) =>
      roster.players.map((player) => [
        player.id,
        { ...player, teamId: roster.id },
      ]),
    ),
  );

  // Rank everyone at their position by last season's points. Ties share a rank,
  // since MFL lists them in a different order each time
  const scores: Record<string, number[]> = {};
  for (const [id, score] of totals) {
    const position = players.get(id)?.position;
    if (position) (scores[position] ??= []).push(score);
  }
  const getRank = (id: string, position: string) => {
    const score = totals.get(id);
    if (score === undefined) return null;

    return (scores[position] ?? []).filter((other) => other > score).length + 1;
  };

  const getCandidate = (
    id: string,
    salary: number,
    rightsTeamId: string,
  ): Candidate[] => {
    const player = players.get(id);
    if (!player) return [];
    const average = averages.get(id);

    return [
      {
        id,
        name: player.name,
        position: player.position,
        nflTeam: player.nflTeam,
        salary: Math.max(salary, MINIMUM_FREE_AGENT_SALARY),
        rightsTeamId,
        rank: getRank(id, player.position),
        average: average === undefined ? null : roundMoney(average),
        age: getAge(year, player.birthdate),
        espnId: player.espnId,
      },
    ];
  };

  const candidates = new Map<string, Candidate>();
  // Contracts that ended last season. No year means a one-year contract
  for (const { id, contractYear, salary, teamId } of lastSeason.values()) {
    if ((contractYear ?? 0) >= year) continue;
    if (!positions.has(players.get(id)?.position ?? "")) continue;
    for (const player of getCandidate(id, salary, teamId)) {
      candidates.set(id, player);
    }
  }
  for (const player of previous?.candidates ?? []) {
    const { id, isAdded, keptBy } = player;
    if (isAdded) {
      const salary = lastSeason.get(id)?.salary ?? 0;
      const [fresh] = getCandidate(id, salary, player.rightsTeamId);
      candidates.set(
        id,
        fresh ? { ...fresh, isAdded, ...(keptBy && { keptBy }) } : player,
      );
    } else if (keepIds.has(id) && !candidates.has(id)) {
      candidates.set(id, player);
    }
  }
  for (const { id, teamId } of added) {
    if (!positions.has(players.get(id)?.position ?? "")) {
      throw new MflError("MFL has no such player");
    }
    for (const player of getCandidate(
      id,
      lastSeason.get(id)?.salary ?? 0,
      teamId,
    )) {
      candidates.set(id, { ...player, isAdded: true });
    }
  }

  // Who has a kept player now: they can be traded or dropped after the season
  const isSetUp = rosters.some((roster) => roster.players.length > 0);
  const getKeptPlayers = (teamId: string) =>
    (isSetUp ? rosters : lastRosters)
      .filter(({ id }) => id === teamId)
      .flatMap((roster) => roster.players)
      .flatMap(({ id, contractYear }) => {
        const last = lastSeason.get(id);
        const player = players.get(id);
        if (!player || !last?.contractYear || last.contractYear < year)
          return [];
        // Dropped and signed again: the old contract is over
        if (contractYear !== last.contractYear || candidates.has(id)) return [];

        return [
          {
            id,
            name: player.name,
            position: player.position,
            salary: last.salary,
            contractYear: last.contractYear,
          },
        ];
      })
      .sort((a, b) => b.salary - a.salary);

  return seasonSchema.parse({
    year,
    updatedAt: Date.now(),
    franchises: teams.map((team) => ({
      ...team,
      adjustments: roundMoney(adjustments[team.id] ?? 0),
      roster: getKeptPlayers(team.id),
    })),
    candidates: [...candidates.values()].sort(
      (a, b) => (b.average ?? 0) - (a.average ?? 0),
    ),
  });
}
