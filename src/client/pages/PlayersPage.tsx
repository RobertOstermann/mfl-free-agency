import { useState } from "react";
import { Link } from "@tanstack/react-router";

import { OrderList } from "@/client/components/OrderList";
import { PageHeader } from "@/client/components/PageHeader";
import { buttonVariants } from "@/client/components/shadcn/ui/button";
import { ANY_TEAM, TeamSelect } from "@/client/components/TeamSelect";
import { useAuction } from "@/client/context/auction";
import { useNow } from "@/client/hooks/useNow";
import { RevealDialog } from "@/client/reveal/RevealDialog";
import { getRevealLength } from "@/client/reveal/timeline";
import { formatMoney } from "@/client/utilities/format";

/** The board: every free agent, and where they ended up. */
export function PlayersPage() {
  const { season, auction, freeAgents, clockOffset } = useAuction();
  const [teamId, setTeamId] = useState(ANY_TEAM);
  const isEmpty =
    teamId !== ANY_TEAM &&
    !freeAgents.some(({ rightsTeamId }) => rightsTeamId === teamId);
  const revealEnds =
    auction.stage === "reveal" && auction.revealAt !== null
      ? auction.revealAt - clockOffset + getRevealLength(freeAgents.length)
      : 0;
  // Not while the reveal is playing, which would give it away
  const isShown = useNow(revealEnds) >= revealEnds && freeAgents.length > 0;
  const signings = Object.values(auction.signings);
  const spent = signings
    .filter(({ teamId }) => teamId)
    .reduce((total, { salary }) => total + salary, 0);

  return (
    <main className="mx-auto flex max-w-400 flex-col gap-section p-page py-8">
      <PageHeader
        title={`${season.year} free agents`}
        description={
          isShown
            ? `${signings.length} of ${freeAgents.length} decided, ${formatMoney(spent)} spent`
            : "The players are listed here once the order is revealed."
        }
      >
        {isShown && <RevealDialog />}
      </PageHeader>
      {isShown ? (
        // At least a screen tall, so the page doesn't jump when filtering
        <section
          aria-label="Free agents"
          className="flex min-h-dvh flex-col gap-4"
        >
          <TeamSelect
            isFilter
            label="MFL Team"
            value={teamId}
            onChange={setTeamId}
          />
          <OrderList rightsTeamId={teamId === ANY_TEAM ? undefined : teamId} />
          {isEmpty && (
            <p className="py-8 text-center text-muted-foreground">
              This team has no rights to a free agent.
            </p>
          )}
        </section>
      ) : (
        <Link to="/" className={buttonVariants({ className: "self-start" })}>
          Go to free agency
        </Link>
      )}
    </main>
  );
}
