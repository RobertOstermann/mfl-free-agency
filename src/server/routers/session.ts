import { z } from "zod";

import { publicProcedure, router } from "@/server/context";
import { signIn, signOut } from "@/server/session";

export const sessionRouter = router({
  get: publicProcedure.query(({ ctx }) => ({
    isSignedIn: ctx.session !== null,
    teamId: ctx.session?.teamId ?? null,
    isCommissioner: ctx.session?.isCommissioner ?? false,
  })),
  signIn: publicProcedure
    .input(
      z.object({
        username: z.string().trim().min(1).max(200),
        password: z.string().min(1).max(200),
      }),
    )
    .mutation(({ ctx, input }) =>
      signIn(ctx.res, input.username, input.password),
    ),
  signOut: publicProcedure.mutation(({ ctx }) => signOut(ctx.req, ctx.res)),
});
