import { createFileRoute } from "@tanstack/react-router";

import { CapPage } from "@/client/pages/CapPage";

export const Route = createFileRoute("/cap")({
  component: CapPage,
});
