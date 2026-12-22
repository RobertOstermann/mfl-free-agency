import type { createDb } from "@/prisma/db";
import { AuctionError } from "@/shared/auction/engine";
import type { AuctionState } from "@/shared/auction/types";
import type { Season } from "@/shared/season";
import { seasonSchema } from "@/shared/season";

let client: ReturnType<typeof createDb> | undefined;

/** Whether everything is saved, or only kept in memory. */
export const isStorageConfigured = () => Boolean(process.env.DATABASE_URL);

/** Use the database, or do nothing when there is none. */
async function withDb<TResult>(
  run: (db: ReturnType<typeof createDb>) => Promise<TResult>,
) {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  try {
    // Imported here so the app runs without a database
    const { createDb } = await import("@/prisma/db");
    client ??= createDb(url);

    return await run(client);
  } catch (error) {
    console.error("The database can't be used", error);
    throw new AuctionError(
      "The database can't be reached. Has `npm run db:update` been run?",
    );
  }
}

export async function loadAuction(year: number) {
  const row = await withDb((db) =>
    db.orm.public.Season.select("state").first({ year }),
  );

  return (row?.state ?? null) as AuctionState | null;
}

export async function saveAuction(year: number, state: AuctionState) {
  const values = { state, updatedAt: new Date() };
  await withDb((db) =>
    db.orm.public.Season.where({ year }).upsert({
      create: { year, ...values },
      update: values,
    }),
  );
}

export async function loadPlayers(year: number) {
  const row = await withDb((db) =>
    db.orm.public.Season.select("players").first({ year }),
  );

  return row?.players ? seasonSchema.parse(row.players) : null;
}

export async function savePlayers(season: Season) {
  const { year } = season;
  const values = { players: season, updatedAt: new Date() };
  await withDb((db) =>
    db.orm.public.Season.where({ year }).upsert({
      create: { year, ...values },
      update: values,
    }),
  );
}
