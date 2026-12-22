import { createFileRoute } from "@tanstack/react-router";

import { PlayersPage } from "@/client/pages/PlayersPage";

export const Route = createFileRoute("/players")({
  component: PlayersPage,
});
