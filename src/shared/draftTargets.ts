import type { CapPlayer } from "@/shared/cap";
import { getCapSummary } from "@/shared/cap";

export type AvailablePlayer = {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  bye: number | null;
  /** ESPN's draft rank */
  rank: number | null;
};

/**
 * Suggest who to add next: the best ranked players, with a preference for
 * positions the team still has to fill and against stacking a bye week.
 */
export function getDraftTargets<TPlayer extends AvailablePlayer>(
  available: TPlayer[],
  roster: (CapPlayer & { bye: number | null })[],
  count = 3,
) {
  const missing = new Set<string>(getCapSummary(roster, 0).missing);

  return available
    .filter(({ rank }) => rank !== null)
    .map((player) => {
      const sameBye = roster.filter(
        ({ bye }) => bye !== null && bye === player.bye,
      ).length;

      return {
        player,
        score:
          (missing.has(player.position) ? 2 : 0) +
          3 / (1 + (player.rank ?? 0) / 50) -
          (sameBye >= 2 ? 0.5 : 0),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ player }) => ({
      ...player,
      isNeeded: missing.has(player.position),
    }));
}
