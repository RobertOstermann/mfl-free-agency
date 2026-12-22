import { useAuction } from "@/client/context/auction";
import { ActionPanel } from "@/client/pages/auction/ActionPanel";
import { BidHistory } from "@/client/pages/auction/BidHistory";
import { Chat } from "@/client/pages/auction/Chat";
import { CommissionerBar } from "@/client/pages/auction/CommissionerBar";
import { SoldCelebration } from "@/client/pages/auction/SoldCelebration";
import { Stage } from "@/client/pages/auction/Stage";
import { TeamList } from "@/client/pages/auction/TeamList";
import { UpNext } from "@/client/pages/auction/UpNext";

/** The last stage: players are auctioned, one at a time. */
export function AuctionPage() {
  const { auction, freeAgents, isCommissioner } = useAuction();
  const player = freeAgents[auction.playerIndex];
  if (!player) {
    return (
      <p className="p-page py-16 text-center">
        There are no players to auction.
      </p>
    );
  }

  return (
    // On wide screens the page fills the window, under the top bar (3.5rem and its
    // border), and only the middle scrolls
    <main className="mx-auto max-w-400 p-page xl:flex xl:h-[calc(100dvh-3.5rem-1px)] xl:flex-col">
      <h1 className="sr-only">Free agency</h1>
      <SoldCelebration />
      {/* The player comes first on small screens, and between the others on wide ones */}
      <div className="grid gap-4 md:grid-cols-2 xl:min-h-0 xl:flex-1 xl:grid-cols-[18rem_minmax(0,1fr)_16rem] xl:grid-rows-[minmax(0,1fr)] 2xl:grid-cols-[22rem_minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-4 md:col-span-2 xl:col-span-1 xl:overflow-y-auto xl:*:shrink-0">
          <UpNext />
          <Stage player={player} />
          <ActionPanel key={`${player.id}-${auction.phase}`} player={player} />
          <BidHistory player={player} />
        </div>
        <Chat className="h-120 xl:order-first xl:h-auto" />
        <TeamList player={player} />
      </div>
      {isCommissioner && <CommissionerBar player={player} />}
    </main>
  );
}
