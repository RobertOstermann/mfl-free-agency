import { z } from "zod";

import { cached, DAY, MINUTE } from "@/server/cache";
import { exportFromMfl } from "@/server/mfl/client";
import { getTeamName } from "@/shared/league";

/** MFL sends a list of one as the item itself, and an empty list as nothing. */
const list = <TItem extends z.ZodType>(item: TItem) =>
  z.preprocess(
    (value) =>
      value === undefined || value === "" || value === null
        ? []
        : Array.isArray(value)
          ? value
          : [value],
    z.array(item),
  );

const optionalText = z.string().optional();
const optionalNumber = z.preprocess(
  (value) => (value === "" || value === undefined ? null : Number(value)),
  z.number().nullable().catch(null),
);

const leagueSchema = z.object({
  league: z.object({
    franchises: z.object({
      franchise: list(
        z.object({
          id: z.string(),
          name: z.string(),
          abbrev: optionalText,
          icon: optionalText,
          logo: optionalText,
        }),
      ),
    }),
  }),
});

const rostersSchema = z.object({
  rosters: z.object({
    franchise: list(
      z.object({
        id: z.string(),
        player: list(
          z.object({
            id: z.string(),
            status: optionalText,
            salary: optionalNumber,
            contractYear: optionalNumber,
          }),
        ),
      }),
    ),
  }),
});

const playersSchema = z.object({
  players: z.object({
    player: list(
      z.object({
        id: z.string(),
        name: z.string(),
        position: z.string(),
        team: optionalText,
        birthdate: optionalText,
        espn_id: optionalText,
      }),
    ),
  }),
});

const adjustmentsSchema = z.object({
  salaryAdjustments: z.preprocess(
    (value) => (value === "" || value === undefined ? {} : value),
    z.object({
      salaryAdjustment: list(
        z.object({ franchise_id: z.string(), amount: optionalNumber }),
      ),
    }),
  ),
});

const salariesSchema = z.object({
  salaries: z.object({
    leagueUnit: z.object({
      player: list(z.object({ id: z.string(), salary: optionalNumber })),
    }),
  }),
});

const byesSchema = z.object({
  nflByeWeeks: z.object({
    team: list(z.object({ id: z.string(), bye_week: optionalNumber })),
  }),
});

const scoresSchema = z.object({
  playerScores: z.object({
    playerScore: list(z.object({ id: z.string(), score: optionalNumber })),
  }),
});

/** MFL writes names last first: `Chase, Ja'Marr`. */
function getFullName(name: string) {
  const [last, first] = name.split(", ");

  return first ? `${first} ${last}` : name;
}

/** The first of a team's images that is an image, over https. */
function getLogo(urls: (string | undefined)[]) {
  const url = urls.find((value) =>
    /^https?:\/\/.+\.(gif|jpe?g|png|webp)$/i.test(value ?? ""),
  );

  return url?.replace(/^http:/, "https:") ?? null;
}

export const getMflTeams = (year: number) =>
  cached(`league-${year}`, DAY, async () => {
    const data = leagueSchema.parse(await exportFromMfl("league", { year }));

    return data.league.franchises.franchise
      .map(({ id, name, abbrev, icon, logo }) => ({
        id,
        name: getTeamName(name, abbrev),
        logo: getLogo([icon, logo]),
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  });

export type MflRosterPlayer = {
  id: string;
  salary: number;
  contractYear: number | null;
};

/** Read every team's roster as it is now. */
export async function readMflRosters(year: number, cookie?: string) {
  const data = rostersSchema.parse(
    await exportFromMfl("rosters", { year, cookie }),
  );

  return data.rosters.franchise.map(({ id, player }) => ({
    id,
    players: player.map((item): MflRosterPlayer => ({
      id: item.id,
      salary: item.salary ?? 0,
      contractYear: item.contractYear,
    })),
  }));
}

export const getMflRosters = (year: number) =>
  cached(`rosters-${year}`, 5 * MINUTE, () => readMflRosters(year));

export const getMflPlayers = (year: number) =>
  cached(`players-${year}`, DAY, async () => {
    const data = playersSchema.parse(
      await exportFromMfl("players", {
        year,
        isGlobal: true,
        params: { DETAILS: "1" },
      }),
    );

    return data.players.player.map((player) => ({
      id: player.id,
      name: getFullName(player.name),
      position: player.position,
      nflTeam: player.team ?? "FA",
      birthdate: player.birthdate ? Number(player.birthdate) * 1000 : null,
      espnId: player.espn_id ?? null,
    }));
  });

/** Each team's total cap charges, by franchise id. */
export const getMflAdjustments = (year: number) =>
  cached(`adjustments-${year}`, 5 * MINUTE, async () => {
    const data = adjustmentsSchema.parse(
      await exportFromMfl("salaryAdjustments", { year }),
    );
    const totals: Record<string, number> = {};
    for (const item of data.salaryAdjustments.salaryAdjustment) {
      totals[item.franchise_id] =
        (totals[item.franchise_id] ?? 0) + (item.amount ?? 0);
    }

    return totals;
  });

/**
 * The salary the league set for each player, by player id. Players nobody has
 * are included: it is what they cost in the draft.
 */
export const getMflSalaries = (year: number) =>
  cached(`salaries-${year}`, 60 * MINUTE, async () => {
    const data = salariesSchema.parse(
      await exportFromMfl("salaries", { year }),
    );

    return Object.fromEntries(
      data.salaries.leagueUnit.player.map(({ id, salary }) => [id, salary]),
    );
  });

/** Bye weeks by NFL team. */
export const getMflByes = (year: number) =>
  cached(`byes-${year}`, DAY, async () => {
    const data = byesSchema.parse(
      await exportFromMfl("nflByeWeeks", { year, isGlobal: true }),
    );

    return Object.fromEntries(
      data.nflByeWeeks.team.map(({ id, bye_week }) => [id, bye_week]),
    );
  });

/** A season's fantasy points by player id: in total, or per game. */
export async function readMflScores(year: number, kind: "YTD" | "AVG") {
  const data = scoresSchema.parse(
    await exportFromMfl("playerScores", { year, params: { W: kind } }),
  );

  return new Map(
    data.playerScores.playerScore.map(({ id, score }) => [id, score ?? 0]),
  );
}
