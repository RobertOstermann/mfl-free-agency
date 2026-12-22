import { z } from "zod";

import { cached, DAY } from "@/server/cache";

const schema = z.array(
  z.object({
    id: z.number(),
    defaultPositionId: z.number(),
    draftRanksByRankType: z
      .object({ STANDARD: z.object({ rank: z.number() }).optional() })
      .optional(),
  }),
);

/** ESPN's draft rankings by ESPN player id. */
export const getEspnRanks = (year: number) =>
  cached(`espn-${year}`, DAY, async () => {
    const response = await fetch(
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/players?view=kona_player_info`,
      {
        headers: {
          "x-fantasy-filter": JSON.stringify({
            players: { filterRanksForRankTypes: { value: ["STANDARD"] } },
          }),
        },
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!response.ok) throw new Error(`ESPN answered ${response.status}`);
    const players = schema.parse(await response.json());

    return Object.fromEntries(
      players.flatMap(({ id, draftRanksByRankType }) => {
        const rank = draftRanksByRankType?.STANDARD?.rank;

        return rank ? [[String(id), rank]] : [];
      }),
    );
  });
