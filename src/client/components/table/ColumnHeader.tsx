import type { Header, RowData, SortDirection } from "@tanstack/react-table";
import { flexRender } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/client/components/shadcn/ui/dropdown-menu";
import { TableHead } from "@/client/components/shadcn/ui/table";
import type { DataTableFeatures } from "@/client/components/table/tableFeatures";

type ColumnHeaderProps<TData extends RowData> = {
  header: Header<DataTableFeatures, TData, unknown>;
  /** Passed in, as the React Compiler can't see it change on `header` */
  sorted: SortDirection | false;
};

/** A column's header, with a menu to sort the table by it. */
export function ColumnHeader<TData extends RowData>({
  header,
  sorted,
}: ColumnHeaderProps<TData>) {
  const { column } = header;
  const { className, isEnd, isHeaderHidden } = column.columnDef.meta ?? {};
  const label = flexRender(column.columnDef.header, header.getContext());

  if (!column.getCanSort()) {
    return (
      <TableHead className={cn({ "text-end": isEnd }, className)}>
        <span className={cn({ "sr-only": isHeaderHidden })}>{label}</span>
      </TableHead>
    );
  }

  const Icon =
    sorted === "desc" ? ArrowDown : sorted === "asc" ? ArrowUp : ChevronsUpDown;

  return (
    <TableHead
      aria-sort={
        sorted === "desc"
          ? "descending"
          : sorted === "asc"
            ? "ascending"
            : "none"
      }
      className={cn({ "text-end": isEnd }, className)}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "-ms-2 gap-1 px-2 has-[>svg]:px-2 data-popup-open:bg-accent",
                { "ms-0 -me-2": isEnd },
              )}
            />
          }
        >
          {label}
          <Icon
            className={cn("size-3.5", { "text-muted-foreground": !sorted })}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align={isEnd ? "end" : "start"}>
          <DropdownMenuItem onClick={() => column.toggleSorting(false)}>
            <ArrowUp />
            Asc
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => column.toggleSorting(true)}>
            <ArrowDown />
            Desc
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => column.clearSorting()}>
            <ChevronsUpDown />
            None
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </TableHead>
  );
}
