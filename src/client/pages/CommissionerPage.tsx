import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/client/components/PageHeader";
import { useAuction } from "@/client/context/auction";
import { ActForTeam } from "@/client/pages/commissioner/ActForTeam";
import { MflExport } from "@/client/pages/commissioner/MflExport";
import { Picks } from "@/client/pages/commissioner/Picks";
import { UpdatePlayers } from "@/client/pages/commissioner/players/UpdatePlayers";
import { StageControl } from "@/client/pages/commissioner/StageControl";
import { trpc } from "@/client/router/trpc";

/** Everything the commissioner decides, outside of running the auction. */
export function CommissionerPage() {
  const { isCommissioner, auction } = useAuction();
  const { data: status } = useQuery(
    trpc.commissioner.status.queryOptions(undefined, {
      enabled: isCommissioner,
    }),
  );

  if (!isCommissioner) {
    return (
      <main className="mx-auto max-w-400 p-page py-8">
        <PageHeader
          title="Commissioner"
          description="Sign in with the commissioner's MFL account to see this page."
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-section p-page py-8">
      <PageHeader title="Commissioner" />
      {status && !status.isSaved && (
        <p
          role="alert"
          className="rounded-lg border border-warning p-4 text-warning"
        >
          There is no database, so everything is lost when the server restarts.
          Set DATABASE_URL to save it.
        </p>
      )}
      <StageControl />
      {auction.stage === "auction" ? <ActForTeam /> : <Picks />}
      <UpdatePlayers />
      <MflExport canExport={status?.canExport ?? false} />
    </main>
  );
}
