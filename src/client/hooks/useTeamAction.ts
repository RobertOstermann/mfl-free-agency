import { useMutation } from "@tanstack/react-query";

import { trpc } from "@/client/router/trpc";
import type { TeamAction } from "@/shared/auction/types";

type WithoutTeam<TAction> = TAction extends TeamAction
  ? Omit<TAction, "teamId">
  : never;

/** An action as the signed-in team, which the server fills in */
export type OwnAction = WithoutTeam<TeamAction>;

/** Act as the signed-in team. Problems are shown as a toast. */
export function useTeamAction() {
  const act = useMutation(trpc.auction.act.mutationOptions());

  return {
    act: (action: OwnAction, onSuccess?: () => void) =>
      act.mutate(action, { onSuccess }),
    isPending: act.isPending,
  };
}
