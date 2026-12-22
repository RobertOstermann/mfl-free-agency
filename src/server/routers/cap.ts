import { publicProcedure, router } from "@/server/context";
import {
  getMflAdjustments,
  getMflByes,
  getMflPlayers,
  getMflRosters,
  getMflSalaries,
} from "@/server/mfl/data";
import { getEspnRanks } from "@/server/mfl/espn";
import { getSeasonYear } from "@/server/season";

/** Positions the league starts */
const POSITIONS = new Set(["QB", "RB", "WR", "TE", "PK", "Def"]);

export const capRouter = router({
  /** Rosters as they are on MFL, and every player who could be added */
  get: publicProcedure.query(async () => {
    const year = getSeasonYear();
    const [players, rosters, adjustments, byes, ranks, salaries] =
      await Promise.all([
        getMflPlayers(year),
        getMflRosters(year),
        getMflAdjustments(year),
        getMflByes(year).catch(
          (): Awaited<ReturnType<typeof getMflByes>> => ({}),
        ),
        getEspnRanks(year).catch((): Record<string, number> => ({})),
        getMflSalaries(year).catch((): Record<string, number | null> => ({})),
      ]);

    return {
      players: players
        .filter(({ position }) => POSITIONS.has(position))
        .map(({ id, name, position, nflTeam, espnId }) => ({
          id,
          name,
          position,
          nflTeam,
          espnId,
          bye: byes[nflTeam] ?? null,
          rank: (espnId && ranks[espnId]) || null,
          salary: salaries[id] ?? null,
        })),
      rosters: rosters.map((roster) => ({
        ...roster,
        adjustments: adjustments[roster.id] ?? 0,
      })),
    };
  }),
});
