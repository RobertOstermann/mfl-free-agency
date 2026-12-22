import { initTRPC, TRPCError } from "@trpc/server";
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";

import { MflError } from "@/server/mfl/client";
import { getSession } from "@/server/session";
import { AuctionError } from "@/shared/auction/engine";

export const createTRPContext = ({
  req,
  res,
}: CreateExpressContextOptions) => ({
  req,
  res,
  session: getSession(req),
});

type TRPCContext = Awaited<ReturnType<typeof createTRPContext>>;

/**
 * Shared tRPC instance.
 *
 * Lives apart from the app router so feature routers can build procedures
 * without importing the app router that mounts them.
 */
const t = initTRPC.context<TRPCContext>().create({
  errorFormatter({ shape, error }) {
    const { cause } = error;
    // These are written for people; anything else could give details away
    const isForPeople =
      cause instanceof AuctionError || cause instanceof MflError;
    const isUnexpected = error.code === "INTERNAL_SERVER_ERROR";
    if (isUnexpected && !isForPeople) console.error(error);

    return {
      ...shape,
      message:
        isUnexpected && !isForPeople
          ? "Something went wrong. Try again"
          : error.code === "BAD_REQUEST"
            ? "That isn't a valid entry"
            : shape.message,
    };
  },
  sse: {
    ping: { enabled: true, intervalMs: 10_000 },
    client: { reconnectAfterInactivityMs: 25_000 },
  },
});

export const router = t.router;

/** Moves the rules or MFL refuse aren't faults of the server. */
export const publicProcedure = t.procedure.use(async ({ next }) => {
  const result = await next();
  if (result.ok) return result;
  const { cause } = result.error;
  if (cause instanceof AuctionError || cause instanceof MflError) {
    throw new TRPCError({ code: "CONFLICT", message: cause.message, cause });
  }

  return result;
});

/** For anyone with a team. */
export const teamProcedure = publicProcedure.use(({ ctx, next }) => {
  const teamId = ctx.session?.teamId;
  if (!teamId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in with your MFL account first",
    });
  }

  return next({ ctx: { ...ctx, teamId } });
});

export const commissionerProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.session?.isCommissioner) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only the commissioner can do that",
    });
  }

  return next({ ctx: { ...ctx, session: ctx.session } });
});
