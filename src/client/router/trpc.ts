import { MutationCache, QueryClient } from "@tanstack/react-query";
import {
  createTRPCClient,
  httpBatchLink,
  httpSubscriptionLink,
  routerType,
  splitLink,
} from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { toast } from "sonner";

import type { AppRouter } from "@/server/trpc";

const URL = "/api/trpc";

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
  mutationCache: new MutationCache({
    // Refused moves, such as a bid that came in too late
    onError: (error) => toast.error(error.message),
  }),
});

export const trpc = createTRPCOptionsProxy<AppRouter>({
  client: createTRPCClient({
    router: routerType<AppRouter>(),
    links: [
      splitLink({
        condition: ({ type }) => type === "subscription",
        true: httpSubscriptionLink({ url: URL }),
        false: httpBatchLink({ url: URL }),
      }),
    ],
  }),
  queryClient,
});
