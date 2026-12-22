import type { CellData, RowData, TableFeatures } from "@tanstack/react-table";

// The interfaces are declared in table-core, so that is what to extend
declare module "@tanstack/table-core" {
  /* eslint-disable @typescript-eslint/no-unused-vars -- Type parameters must match the originals to merge */
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData,
  > {
    /** Classes for the column's header and cells */
    className?: string;
    /** Lines the column up at the end, for amounts */
    isEnd?: boolean;
    /** Text about as long as a cell's, to size it while the table loads */
    placeholder?: string;
    /** Only reads the header to screen readers, such as over buttons */
    isHeaderHidden?: boolean;
  }
  /* eslint-enable @typescript-eslint/no-unused-vars */
}
