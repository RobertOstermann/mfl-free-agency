import { createContext, use } from "react";

import type { AuctionSnapshot } from "@/server/auction/store";
import type { getAuctionRosters } from "@/shared/cap";
import type { Candidate, Franchise, Season } from "@/shared/season";

export type AuctionContextValue = {
  season: Season;
  auction: AuctionSnapshot;
  /** The signed-in team, or `null` for someone watching */
  myTeamId: string | null;
  isSignedIn: boolean;
  isCommissioner: boolean;
  /** Whether changes are coming in live */
  isLive: boolean;
  /** Add this to the browser's clock to get the server's */
  clockOffset: number;
  /** The players up for auction, in order; empty until the reveal */
  freeAgents: Candidate[];
  rosters: ReturnType<typeof getAuctionRosters>;
  getTeam: (id: string) => Franchise | undefined;
};

export const AuctionContext = createContext<AuctionContextValue | null>(null);

export function useAuction() {
  const value = use(AuctionContext);
  if (!value) throw new Error("useAuction needs an AuctionProvider");

  return value;
}
