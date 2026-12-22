import { z } from "zod";

import { isStorageConfigured } from "@/server/auction/storage";
import {
  act,
  clearChat,
  getAuction,
  notify,
  undo,
} from "@/server/auction/store";
import { commissionerProcedure, router } from "@/server/context";
import { MflError } from "@/server/mfl/client";
import { readMflRosters } from "@/server/mfl/data";
import { compareWithMfl, exportSignings } from "@/server/mfl/export";
import {
  addPlayer,
  editPlayer,
  findOtherPlayers,
  removePlayer,
  revertPlayer,
} from "@/server/players";
import { getLiveSeason, getSeasonYear, updateSeason } from "@/server/season";
import {
  commissionerActionSchema,
  teamActionSchema,
} from "@/shared/auction/types";
import { candidateEditSchema } from "@/shared/season";

const playerId = z.string().regex(/^\d{4,}$/);

export const commissionerRouter = router({
  status: commissionerProcedure.query(({ ctx }) => ({
    isSaved: isStorageConfigured(),
    canExport: ctx.session.mflCookie !== null,
  })),
  control: commissionerProcedure
    .input(commissionerActionSchema)
    .mutation(({ input }) => act(input)),
  /** Act for a team that isn't there */
  actFor: commissionerProcedure
    .input(teamActionSchema)
    .mutation(({ input }) => act(input)),
  undo: commissionerProcedure.mutation(() => undo()),
  clearChat: commissionerProcedure.mutation(() => clearChat()),
  /**
   * Every team's picks and the order, before the reveal. Asked for separately,
   * as the commissioner usually has a team too.
   */
  secrets: commissionerProcedure.query(async () => {
    const { entries, order } = await getAuction();

    return { entries, order };
  }),

  /** Read players, teams and rosters from MFL again */
  updatePlayers: commissionerProcedure.mutation(async () => {
    const { candidates } = await updateSeason();
    notify();

    return { count: candidates.length };
  }),

  /** Players who could be added */
  findPlayers: commissionerProcedure
    .input(z.object({ search: z.string().trim().min(2).max(50) }))
    .query(({ input }) => findOtherPlayers(input.search)),
  addPlayer: commissionerProcedure
    .input(z.object({ id: playerId, teamId: z.string().regex(/^\d{4}$/) }))
    .mutation(({ input }) => addPlayer(input)),
  editPlayer: commissionerProcedure
    .input(z.object({ id: playerId, edit: candidateEditSchema }))
    .mutation(({ input }) => editPlayer(input.id, input.edit)),
  /** Go back to MFL's values for an edited player */
  revertPlayer: commissionerProcedure
    .input(z.object({ id: playerId }))
    .mutation(({ input }) => revertPlayer(input.id)),
  removePlayer: commissionerProcedure
    .input(z.object({ id: playerId }))
    .mutation(({ input }) => removePlayer(input.id)),

  /** What an export would change */
  exportPreview: commissionerProcedure.query(async ({ ctx }) => {
    const { signings } = await getAuction();
    if (!Object.values(signings).some(({ teamId }) => teamId)) return [];

    return compareWithMfl(
      await getLiveSeason(),
      signings,
      await readMflRosters(getSeasonYear(), ctx.session.mflCookie ?? undefined),
    );
  }),
  exportSignings: commissionerProcedure
    .input(
      z.object({
        playerIds: z.array(z.string()).min(1),
        method: z.enum(["auction", "add"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.session.mflCookie) {
        throw new MflError("Sign out and in again to connect to MFL");
      }
      const { signings } = await getAuction();

      return exportSignings({
        season: await getLiveSeason(),
        signings,
        cookie: ctx.session.mflCookie,
        ...input,
      });
    }),
});
