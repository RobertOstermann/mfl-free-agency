import { createFileRoute } from "@tanstack/react-router";

import { CommissionerPage } from "@/client/pages/CommissionerPage";

export const Route = createFileRoute("/commissioner")({
  component: CommissionerPage,
});
