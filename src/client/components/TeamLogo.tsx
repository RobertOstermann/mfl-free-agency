import { useState } from "react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { useAuction } from "@/client/context/auction";

type TeamLogoProps = { teamId: string; className?: string };

/** A team's icon from MFL, or its initials when it has none that loads. */
export function TeamLogo({ teamId, className }: TeamLogoProps) {
  const team = useAuction().getTeam(teamId);
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const name = team?.name ?? teamId;
  const classes = cn(
    "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-surface-raised object-cover font-display text-sm",
    className,
  );

  if (!team?.logo || team.logo === failedLogo) {
    return (
      <span className={classes} aria-hidden>
        {name.slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={team.logo}
      alt=""
      className={classes}
      referrerPolicy="no-referrer"
      onError={() => setFailedLogo(team.logo)}
    />
  );
}
