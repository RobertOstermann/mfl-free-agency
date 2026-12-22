import { on } from "node:events";
import { z } from "zod";

import {
  act,
  auctionEmitter,
  connect,
  getSnapshot,
  say,
} from "@/server/auction/store";
import { publicProcedure, router, teamProcedure } from "@/server/context";
import { getLiveSeason } from "@/server/season";
import { getAnnouncements } from "@/server/voice/voice";
import { getFreeAgents } from "@/shared/auction/engine";
import { teamActionSchema } from "@/shared/auction/types";

/** Any action but its team, which is the signed-in one */
const ownActionSchema = z.preprocess(
  (value) => (typeof value === "object" ? { ...value, teamId: "0000" } : value),
  teamActionSchema,
);

export const auctionRouter = router({
  /** The season's teams and eligible players */
  season: publicProcedure.query(() => getLiveSeason()),
  /** The auction, sent again after every change */
  live: publicProcedure.subscription(async function* ({ ctx, signal }) {
    const viewer = {
      teamId: ctx.session?.teamId ?? null,
      isCommissioner: ctx.session?.isCommissioner ?? false,
    };
    // Listening starts first, so no change is missed in between
    const changes = on(auctionEmitter, "change", { signal });
    const disconnect = connect(viewer.teamId);
    try {
      yield await getSnapshot(viewer);
      for await (const change of changes) {
        void change;
        yield await getSnapshot(viewer);
      }
    } finally {
      disconnect();
    }
  }),
  /**
   * What the voice says in the reveal. Only for the order the person can see,
   * so it gives nothing away before that.
   */
  announcements: publicProcedure
    .input(z.object({ order: z.array(z.string()).max(200) }))
    .query(async ({ input }) => {
      const { order, rights } = await getSnapshot({
        teamId: null,
        isCommissioner: false,
      });
      if (!order.length || order.join() !== input.order.join()) {
        return { announcements: [], isComplete: true };
      }
      const players = getFreeAgents(await getLiveSeason(), { order, rights });

      return getAnnouncements(players.map(({ name }) => name));
    }),
  act: teamProcedure
    .input(ownActionSchema)
    .mutation(({ ctx, input }) => act({ ...input, teamId: ctx.teamId })),
  say: teamProcedure
    .input(
      z.object({
        to: z
          .string()
          .regex(/^\d{4}$/)
          .nullable(),
        text: z.string().trim().min(1).max(500),
      }),
    )
    .mutation(({ ctx, input }) => say(ctx.teamId, input.to, input.text)),
});
