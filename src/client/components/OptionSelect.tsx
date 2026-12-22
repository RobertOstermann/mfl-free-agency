import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/shadcn/ui/select";

type OptionSelectProps = {
  id?: string;
  /** For a select without a visible label */
  label?: string;
  /** What to show for each value */
  options: Record<string, string>;
  value: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: string) => void;
};

export function OptionSelect({
  id,
  label,
  options,
  value,
  disabled,
  className,
  onChange,
}: OptionSelectProps) {
  return (
    <Select
      items={options}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger id={id} aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([key, text]) => (
          <SelectItem key={key} value={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
