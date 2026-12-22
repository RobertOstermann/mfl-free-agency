import type { ReactNode } from "react";
import { useState } from "react";
import type {
  ColumnFiltersState,
  ReactTable,
  RowData,
  SortingState,
} from "@tanstack/react-table";
import { flexRender, functionalUpdate, useTable } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import { cn } from "@/client/components/shadcn/lib/utils";
import { Button } from "@/client/components/shadcn/ui/button";
import { Input } from "@/client/components/shadcn/ui/input";
import { Skeleton } from "@/client/components/shadcn/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/client/components/shadcn/ui/table";
import { SkeletonText } from "@/client/components/SkeletonText";
import { ColumnHeader } from "@/client/components/table/ColumnHeader";
import type {
  DataTableColumnDef,
  DataTableFeatures,
} from "@/client/components/table/tableFeatures";
import { dataTableFeatures } from "@/client/components/table/tableFeatures";

type DataTableProps<TData extends RowData> = {
  /** What the table lists, for screen readers */
  label: string;
  columns: DataTableColumnDef<TData>[];
  data: TData[];
  getRowId: (row: TData) => string;
  initialSorting?: SortingState;
  /** Adds a search, with this as its placeholder */
  search?: string;
  /** Splits the rows into pages of this many */
  pageSize?: number;
  /** Shown in place of the rows when there are none */
  emptyText: string;
  /** Filters under the search. They can set a column's filter on the table */
  toolbar?: (table: ReactTable<DataTableFeatures, TData>) => ReactNode;
  getRowClassName?: (row: TData) => string | undefined;
  /** Shows this many skeleton rows, under the real headers, while data loads */
  loadingRows?: number;
};

/** A table with sortable headers and, if asked for, a search and pages. */
export function DataTable<TData extends RowData>({
  label,
  columns,
  data,
  getRowId,
  initialSorting = [],
  search,
  pageSize,
  emptyText,
  toolbar,
  getRowClassName,
  loadingRows = 0,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState(initialSorting);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [pageIndex, setPageIndex] = useState(0);

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    getRowId,
    globalFilterFn: "includesString",
    manualPagination: !pageSize,
    // Only a new filter or order goes back to the first page, not new data
    autoResetPageIndex: false,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      pagination: { pageIndex, pageSize: pageSize ?? data.length },
    },
    onSortingChange: (updater) => {
      setSorting((old) => functionalUpdate(updater, old));
      setPageIndex(0);
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters((old) => functionalUpdate(updater, old));
      setPageIndex(0);
    },
  });

  const matches = table.getFilteredRowModel().rows.length;
  const pages = pageSize ? Math.max(Math.ceil(matches / pageSize), 1) : 1;
  // The last page can go away, such as when its only row does
  if (pageIndex >= pages) setPageIndex(pages - 1);
  const { rows } = table.getRowModel();

  return (
    // Nothing to sort or search yet while it loads
    <div
      className="flex flex-col gap-3"
      inert={loadingRows > 0}
      aria-busy={loadingRows > 0}
    >
      {search && (
        <div className="relative">
          <Search className="absolute start-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label={search}
            placeholder={search}
            className="ps-9"
            value={globalFilter}
            onChange={(event) => {
              setGlobalFilter(event.target.value);
              setPageIndex(0);
            }}
          />
        </div>
      )}
      {toolbar?.(table)}
      <div className="overflow-x-auto rounded-lg border">
        <Table
          aria-label={label}
          className="max-sm:[&_td]:px-2 max-sm:[&_th]:px-2"
        >
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => {
                  const sort = sorting.find(({ id }) => id === header.id);

                  return (
                    <ColumnHeader
                      key={header.id}
                      header={header}
                      sorted={sort ? (sort.desc ? "desc" : "asc") : false}
                    />
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                className={getRowClassName?.(row.original)}
              >
                {row.getAllCells().map((cell) => {
                  const { className, isEnd } = cell.column.columnDef.meta ?? {};

                  return (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        { "text-end tabular-nums": isEnd },
                        className,
                      )}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
            {Array.from({ length: loadingRows }, (_, index) => (
              <TableRow key={index}>
                {table
                  .getAllLeafColumns()
                  .map(({ id, columnDef: { meta } }) => (
                    <TableCell
                      key={id}
                      className={cn(
                        { "text-end": meta?.isEnd },
                        meta?.className,
                      )}
                    >
                      {meta?.isHeaderHidden ? (
                        <Skeleton className="ms-auto size-9" />
                      ) : (
                        <SkeletonText>{meta?.placeholder ?? "00"}</SkeletonText>
                      )}
                    </TableCell>
                  ))}
              </TableRow>
            ))}
            {rows.length === 0 && loadingRows === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={columns.length}
                  className="py-8 text-center whitespace-normal text-muted-foreground"
                >
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {pageSize && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">
            {loadingRows > 0 ? (
              <SkeletonText>1000 rows</SkeletonText>
            ) : (
              `${matches} ${matches === 1 ? "row" : "rows"}`
            )}
          </span>
          <span className="flex items-center gap-2 tabular-nums">
            {loadingRows > 0 ? (
              <SkeletonText>Page 1 of 10</SkeletonText>
            ) : (
              `Page ${pageIndex + 1} of ${pages}`
            )}
            <Button
              size="icon"
              variant="outline"
              aria-label="Previous page"
              disabled={pageIndex === 0}
              onClick={() => setPageIndex(pageIndex - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              variant="outline"
              aria-label="Next page"
              disabled={pageIndex >= pages - 1}
              onClick={() => setPageIndex(pageIndex + 1)}
            >
              <ChevronRight />
            </Button>
          </span>
        </div>
      )}
    </div>
  );
}
