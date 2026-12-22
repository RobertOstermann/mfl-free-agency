import { useState } from "react";
import { UserRound } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { getHeadshot, getNflTeam } from "@/shared/nfl";

type PlayerPhotoProps = {
  player: { name: string; espnId: string | null; nflTeam: string };
  className?: string;
};

/** A player's headshot; a defense gets its team's logo. */
export function PlayerPhoto({ player, className }: PlayerPhotoProps) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const photo = getHeadshot(player.espnId) ?? getNflTeam(player.nflTeam).logo;

  if (!photo || photo === failedPhoto) {
    return (
      <span
        className={cn("flex items-end justify-center text-navy-500", className)}
        aria-hidden
      >
        <UserRound className="size-3/4" />
      </span>
    );
  }

  return (
    <img
      src={photo}
      alt=""
      className={cn("object-cover object-top", className)}
      onError={() => setFailedPhoto(photo)}
    />
  );
}
