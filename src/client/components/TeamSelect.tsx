import { SearchSelect } from "@/client/components/SearchSelect";
import { cn } from "@/client/components/shadcn/lib/utils";
import { useAuction } from "@/client/context/auction";

/** The value while no team is chosen, when filtering */
export const ANY_TEAM = "";

type TeamSelectProps = {
  label: string;
  value: string;
  disabled?: boolean;
  /** Can be left empty, for every team, and puts the person's own team first */
  isFilter?: boolean;
  className?: string;
  onChange: (teamId: string) => void;
};

export function TeamSelect({ isFilter, className, ...props }: TeamSelectProps) {
  const { season, myTeamId } = useAuction();
  const teams = Object.fromEntries(
    season.franchises.map(({ id, name }) => [id, name]),
  );
  const filters = {
    ...(myTeamId && { [myTeamId]: "My players" }),
    ...Object.fromEntries(
      Object.entries(teams).filter(([id]) => id !== myTeamId),
    ),
  };

  return (
    <SearchSelect
      {...props}
      options={isFilter ? filters : teams}
      placeholder={isFilter ? props.label : undefined}
      // So "My players" is also found by the team's name
      keywords={teams}
      className={cn("w-44", className)}
    />
  );
}
