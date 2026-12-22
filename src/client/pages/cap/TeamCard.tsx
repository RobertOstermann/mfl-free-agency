import { cn } from "@/client/components/shadcn/lib/utils";
import { SkeletonText } from "@/client/components/SkeletonText";
import { formatMoney } from "@/client/utilities/format";
import type { CapSummary } from "@/shared/cap";
import { SALARY_CAP } from "@/shared/league";

type TeamCardProps = {
  team: { id: string; name: string };
  /** `null` while it loads */
  cap: CapSummary | null;
  isSelected: boolean;
  onSelect: () => void;
};

/** A team's room at a glance. Pressing it shows the team. */
export function TeamCard({ team, cap, isSelected, onSelect }: TeamCardProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-start transition-colors outline-none hover:bg-surface-raised focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary"
    >
      <span className="truncate font-medium text-navy-50">{team.name}</span>
      <span className="flex items-baseline justify-between">
        <span className="font-display text-2xl text-navy-50 tabular-nums">
          {cap ? formatMoney(cap.room) : <SkeletonText>$100.00</SkeletonText>}
        </span>
        <span className="text-xs text-muted-foreground">
          {cap ? `${cap.openSpots} open` : <SkeletonText>10 open</SkeletonText>}
        </span>
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-muted">
        {cap && (
          <span
            className={cn("block h-full bg-primary", {
              "bg-destructive": cap.room < 0,
            })}
            style={{
              width: `${Math.min((cap.spent / SALARY_CAP) * 100, 100)}%`,
            }}
          />
        )}
      </span>
    </button>
  );
}
