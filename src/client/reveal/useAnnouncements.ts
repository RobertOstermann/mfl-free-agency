import { useQuery } from "@tanstack/react-query";

import { useAuction } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";
import type { Announcement } from "@/shared/announcement";

const NONE: Announcement[] = [];

/** What the voice says for each player. Empty until it loads. */
export function useAnnouncements() {
  const { auction } = useAuction();
  const { data } = useQuery(
    trpc.auction.announcements.queryOptions(
      { order: auction.order },
      {
        enabled: auction.order.length > 0,
        staleTime: Infinity,
        // More follow while the server is still making them
        refetchInterval: ({ state }) =>
          state.data && !state.data.isComplete ? 2000 : false,
      },
    ),
  );

  return data?.announcements ?? NONE;
}
