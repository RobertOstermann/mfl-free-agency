import { createFileRoute } from "@tanstack/react-router";

import { useAuction } from "@/client/context/auction";
import { AuctionPage } from "@/client/pages/auction/AuctionPage";
import { EntryPage } from "@/client/pages/EntryPage";
import { RevealPage } from "@/client/pages/RevealPage";

export const Route = createFileRoute("/")({
  component: StagePage,
});

/** Shows what the commissioner has the league doing, for everyone at once. */
function StagePage() {
  const { stage } = useAuction().auction;

  if (stage === "entry") return <EntryPage />;
  if (stage === "reveal") return <RevealPage />;

  return <AuctionPage />;
}
