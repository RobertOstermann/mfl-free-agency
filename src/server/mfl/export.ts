import { clearCached } from "@/server/cache";
import { importToMfl, MflError } from "@/server/mfl/client";
import type { MflRosterPlayer } from "@/server/mfl/data";
import { readMflRosters } from "@/server/mfl/data";
import type { AuctionState } from "@/shared/auction/types";
import { getExpiryYear } from "@/shared/league";
import type { Season } from "@/shared/season";

/**
 * How a player stands on MFL:
 *
 * - `add`: on no roster, so has to be added
 * - `salary`: on the right roster, with another salary or contract year
 * - `done`: nothing to change
 * - `conflict`: on another team's roster, which is for the commissioner to sort
 *   out on MFL
 */
export type ExportStatus = "add" | "salary" | "done" | "conflict";

export type ExportRow = {
  playerId: string;
  name: string;
  teamId: string;
  salary: number;
  contractYear: number;
  status: ExportStatus;
  /** What MFL has now */
  current: {
    teamId: string;
    salary: number;
    contractYear: number | null;
  } | null;
};

type Rosters = { id: string; players: MflRosterPlayer[] }[];

/** Compare the auction's signings with MFL's rosters. */
export function compareWithMfl(
  season: Season,
  signings: AuctionState["signings"],
  rosters: Rosters,
): ExportRow[] {
  const onMfl = new Map(
    rosters.flatMap(({ id: teamId, players }) =>
      players.map(({ id, salary, contractYear }) => [
        id,
        { teamId, salary, contractYear },
      ]),
    ),
  );

  return season.candidates.flatMap((player) => {
    const signing = signings[player.id];
    if (!signing?.teamId || !signing.years) return [];
    const { teamId, salary, years } = signing;
    const contractYear = getExpiryYear(season.year, years);
    const current = onMfl.get(player.id) ?? null;

    let status: ExportStatus = "add";
    if (current) {
      if (current.teamId !== teamId) status = "conflict";
      else {
        status =
          current.salary === salary && current.contractYear === contractYear
            ? "done"
            : "salary";
      }
    }

    return [
      {
        playerId: player.id,
        name: player.name,
        teamId,
        salary,
        contractYear,
        status,
        current,
      },
    ];
  });
}

// Ids are digits and salaries are numbers, so nothing here needs escaping
export const getAuctionXml = (rows: ExportRow[]) =>
  `<auctionResults><auctionUnit unit="LEAGUE">${rows
    .map(
      ({ playerId, teamId, salary }) =>
        `<auction player="${playerId}" franchise="${teamId}" winningBid="${salary.toFixed(2)}" status="ROSTER"/>`,
    )
    .join("")}</auctionUnit></auctionResults>`;

export const getSalariesXml = (rows: ExportRow[]) =>
  `<salaries><leagueUnit unit="LEAGUE">${rows
    .map(
      ({ playerId, salary, contractYear }) =>
        `<player id="${playerId}" salary="${salary.toFixed(2)}" contractYear="${contractYear}"/>`,
    )
    .join("")}</leagueUnit></salaries>`;

/** `auction` loads all players at once; `add` adds them one by one */
export type ExportMethod = "auction" | "add";

type ExportInput = {
  season: Season;
  signings: AuctionState["signings"];
  playerIds: string[];
  method: ExportMethod;
  cookie: string;
};

let isRunning = false;

/**
 * Put signed players on their teams' MFL rosters, with salary and contract
 * year, then read the rosters again to see that it worked.
 *
 * Only what differs from MFL is sent, so running it again is safe. Players on
 * another team's roster are left alone.
 */
export async function exportSignings(input: ExportInput) {
  if (isRunning) throw new MflError("An export is already running");
  isRunning = true;
  try {
    return await runExport(input);
  } finally {
    isRunning = false;
    clearCached(`rosters-${input.season.year}`);
  }
}

async function runExport({
  season,
  signings,
  playerIds,
  method,
  cookie,
}: ExportInput) {
  const { year } = season;
  const compare = async () =>
    compareWithMfl(season, signings, await readMflRosters(year, cookie)).filter(
      ({ playerId }) => playerIds.includes(playerId),
    );
  const errors: string[] = [];
  const attempt = async (label: string, request: () => Promise<void>) => {
    try {
      await request();
    } catch (error) {
      const message =
        error instanceof MflError ? error.message : "no answer from MFL";
      errors.push(`${label}: ${message}`);
    }
  };

  const toAdd = (await compare()).filter(({ status }) => status === "add");
  if (toAdd.length && method === "auction") {
    await attempt("Adding players", () =>
      // Without OVERWRITE, MFL adds to the rosters instead of replacing them
      importToMfl("auctionResults", {
        year,
        cookie,
        params: { DATA: getAuctionXml(toAdd) },
      }),
    );
  } else {
    for (const row of toAdd) {
      await attempt(`Adding ${row.name}`, () =>
        importToMfl("fcfsWaiver", {
          year,
          cookie,
          params: { ADD: row.playerId, FRANCHISE_ID: row.teamId },
        }),
      );
    }
  }

  // Only players who made it onto the right roster get a salary
  const toPay = (await compare()).filter(({ status }) => status === "salary");
  if (toPay.length) {
    await attempt("Setting salaries", () =>
      importToMfl("salaries", {
        year,
        cookie,
        // Without APPEND, MFL erases every salary that isn't sent
        params: { APPEND: "1", DATA: getSalariesXml(toPay) },
      }),
    );
  }

  return { rows: await compare(), errors };
}
