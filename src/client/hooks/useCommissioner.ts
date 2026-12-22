import { useMutation } from "@tanstack/react-query";

import { trpc } from "@/client/router/trpc";

/** The commissioner's controls. Problems are shown as a toast. */
export function useCommissioner() {
  const control = useMutation(trpc.commissioner.control.mutationOptions());
  const undo = useMutation(trpc.commissioner.undo.mutationOptions());

  return {
    control: control.mutate,
    undo: () => undo.mutate(),
    isPending: control.isPending || undo.isPending,
  };
}
