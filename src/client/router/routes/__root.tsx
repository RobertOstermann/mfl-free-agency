import { createRootRoute, Outlet } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";

import { NavBar } from "@/client/components/NavBar";
import { Toaster } from "@/client/components/shadcn/ui/sonner";
import { AuctionProvider } from "@/client/context/AuctionProvider";

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  return (
    <MotionConfig reducedMotion="user">
      <AuctionProvider>
        <NavBar />
        <Outlet />
      </AuctionProvider>
      <Toaster />
    </MotionConfig>
  );
}
