import { Button } from "@/client/components/shadcn/ui/button";
import { POSITIONS } from "@/shared/season";

type PositionFilterProps = {
  /** The column's filter: a position, or `undefined` for all of them */
  value: unknown;
  onChange: (position: string | undefined) => void;
};

/** Chips that filter a table by position. */
export function PositionFilter({ value, onChange }: PositionFilterProps) {
  return ["All", ...POSITIONS].map((option) => {
    const position = option === "All" ? undefined : option;

    return (
      <Button
        key={option}
        size="sm"
        variant="chip"
        aria-pressed={value === position}
        onClick={() => onChange(position)}
      >
        {option}
      </Button>
    );
  });
}
