import { useQuery } from "@tanstack/react-query";

import { useAuction } from "@/client/context/auction";
import { loadReveal } from "@/client/reveal/loadReveal";

/** Everything the reveal draws, with its images loaded. */
export function useRevealData() {
  const { season, freeAgents, auction } = useAuction();

  return useQuery({
    queryKey: ["reveal", season, freeAgents, auction.entries],
    queryFn: () => loadReveal(season, freeAgents, auction.entries),
    staleTime: Infinity,
  });
}
