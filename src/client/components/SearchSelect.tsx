import { useState } from "react";
import { Combobox } from "@base-ui/react/combobox";
import Fuse from "fuse.js";
import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import { FUSE_OPTIONS } from "@/client/utilities/fuse";

type SearchSelectProps = {
  id?: string;
  /** For a select without a visible label */
  label?: string;
  /** What to show for each value */
  options: Record<string, string>;
  /** Other text that finds a value, such as an abbreviation */
  keywords?: Record<string, string>;
  /** Grayed out while the value is `""`. Also lets the person clear the value */
  placeholder?: string;
  value: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: string) => void;
};

/** An `OptionSelect` for longer lists, with a fuzzy search. */
export function SearchSelect({
  id,
  label,
  options,
  keywords,
  placeholder,
  value,
  disabled,
  className,
  onChange,
}: SearchSelectProps) {
  const [search, setSearch] = useState("");
  const query = search.trim();
  const values = Object.keys(options);
  const matches = query
    ? new Fuse(
        values.map((key) => ({
          key,
          text: options[key] ?? "",
          keywords: keywords?.[key] ?? "",
        })),
        { ...FUSE_OPTIONS, keys: ["text", "keywords"] },
      )
        .search(query)
        .map(({ item }) => item.key)
    : values;
  const canClear = placeholder !== undefined && value !== "" && !disabled;

  return (
    <Combobox.Root
      items={values}
      filteredItems={matches}
      itemToStringLabel={(key: string) => options[key] ?? key}
      value={value || null}
      disabled={disabled}
      autoHighlight
      inputValue={search}
      onInputValueChange={setSearch}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <div className={cn("group/select relative", className)}>
        <Combobox.Trigger
          id={id}
          aria-label={label}
          render={
            <Button
              variant="input"
              // Stays highlighted while the pointer is on the clear button
              className="w-full justify-between px-3 font-normal dark:group-hover/select:bg-input/50"
            />
          }
        >
          <span
            className={cn("truncate", {
              "text-muted-foreground": !value,
              "pe-4": canClear,
            })}
          >
            {value ? (options[value] ?? value) : placeholder}
          </span>
          {!canClear && (
            <ChevronDownIcon className="size-4 text-muted-foreground opacity-50" />
          )}
        </Combobox.Trigger>
        {canClear && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute end-0 top-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
            aria-label={`Clear ${label ?? placeholder}`}
            onClick={() => onChange("")}
          >
            <XIcon className="size-4" />
          </Button>
        )}
      </div>
      <Combobox.Portal>
        <Combobox.Positioner
          sideOffset={4}
          align="start"
          className="isolate z-(--z-overlay)"
        >
          <Combobox.Popup
            aria-label={label ?? "Options"}
            className="flex max-h-[min(20rem,var(--available-height))] w-(--anchor-width) min-w-44 origin-(--transform-origin) flex-col overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95"
          >
            <div className="flex h-9 shrink-0 items-center gap-2 border-b px-3">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
              <Combobox.Input
                aria-label="Search"
                placeholder="Search"
                className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
              />
            </div>
            <Combobox.Empty className="text-center text-sm text-muted-foreground not-empty:py-6">
              No matches
            </Combobox.Empty>
            <Combobox.List className="min-h-0 scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:hidden">
              {(key: string) => (
                <Combobox.Item
                  key={key}
                  value={key}
                  className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none hover:cursor-pointer data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {options[key]}
                  </span>
                  <Combobox.ItemIndicator>
                    <CheckIcon className="size-4 text-muted-foreground" />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
