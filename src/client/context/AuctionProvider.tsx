import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSubscription } from "@trpc/tanstack-react-query";
import { LoaderCircle, RotateCcw } from "lucide-react";

import { Button } from "@/client/components/shadcn/ui/button";
import { StatusMessage } from "@/client/components/StatusMessage";
import type { AuctionContextValue } from "@/client/context/auction";
import { AuctionContext } from "@/client/context/auction";
import { trpc } from "@/client/router/trpc";
import { getFreeAgents } from "@/shared/auction/engine";
import { getAuctionRosters } from "@/shared/cap";

const getClockOffset = (serverTime: number) => serverTime - Date.now();

/** Loads the season and follows the auction live, for the whole site. */
export function AuctionProvider({ children }: { children: ReactNode }) {
  const session = useQuery(trpc.session.get.queryOptions());
  const season = useQuery(trpc.auction.season.queryOptions());
  const [clockOffset, setClockOffset] = useState(-Infinity);
  const live = useSubscription(
    trpc.auction.live.subscriptionOptions(undefined, {
      onData: ({ serverTime }) => {
        const offset = getClockOffset(serverTime);
        // Delays on the way make it smaller, so the largest is the closest
        setClockOffset((current) => Math.max(current, offset));
      },
    }),
  );
  const [isSlow, setIsSlow] = useState(false);

  const auction = live.data;
  const { refetch } = season;
  const seasonUpdatedAt = auction?.seasonUpdatedAt;
  useEffect(() => {
    if (seasonUpdatedAt) void refetch();
  }, [refetch, seasonUpdatedAt]);

  const value = useMemo((): AuctionContextValue | null => {
    if (!session.data || !season.data || !auction) return null;
    const franchises = new Map(
      season.data.franchises.map((team) => [team.id, team]),
    );

    return {
      season: season.data,
      auction,
      myTeamId: session.data.teamId,
      isSignedIn: session.data.isSignedIn,
      isCommissioner: session.data.isCommissioner,
      isLive: live.status === "pending",
      clockOffset: 0,
      freeAgents: getFreeAgents(season.data, auction),
      rosters: getAuctionRosters(season.data, auction.signings),
      getTeam: (id) => franchises.get(id),
    };
  }, [session.data, season.data, auction, live.status]);

  const isWaiting = value === null;
  useEffect(() => {
    if (!isWaiting) return undefined;
    const timer = setTimeout(() => setIsSlow(true), 25_000);

    return () => clearTimeout(timer);
  }, [isWaiting]);

  const error = session.error ?? season.error ?? live.error;
  if (!value && (error ?? isSlow)) {
    return (
      <StatusMessage
        title={error ? "Can't connect" : "Still warming up"}
        description={
          <p role="alert">
            {/* Only the server's own messages are written for people */}
            {error?.data
              ? error.message
              : "The site isn't answering yet. If it just restarted, that can take a minute. Otherwise, check your connection."}
          </p>
        }
      >
        <Button size="lg" onClick={() => window.location.reload()}>
          <RotateCcw />
          Try again
        </Button>
      </StatusMessage>
    );
  }
  if (!value) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <LoaderCircle
          className="size-10 animate-spin text-primary"
          aria-label="Loading"
        />
      </div>
    );
  }

  return (
    <AuctionContext
      value={{
        ...value,
        clockOffset: Number.isFinite(clockOffset) ? clockOffset : 0,
      }}
    >
      {children}
    </AuctionContext>
  );
}
