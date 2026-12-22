import { createExpressMiddleware } from "@trpc/server/adapters/express";

import { createTRPContext, router } from "@/server/context";
import { auctionRouter } from "@/server/routers/auction";
import { capRouter } from "@/server/routers/cap";
import { commissionerRouter } from "@/server/routers/commissioner";
import { sessionRouter } from "@/server/routers/session";

export const appRouter = router({
  commissioner: commissionerRouter,
  session: sessionRouter,
  auction: auctionRouter,
  cap: capRouter,
});

export const trpcMiddleWare = createExpressMiddleware({
  router: appRouter,
  createContext: createTRPContext,
});

export type AppRouter = typeof appRouter;
