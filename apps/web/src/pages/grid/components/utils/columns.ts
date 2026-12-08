import type { ColDef, ValueGetterParams } from "ag-grid-community";
import type { CustomerRow } from "contracts";
import { SlotCell } from "../SlotCell";
import { StatusCell } from "../StatusCell";
import type { GridRowData } from "../types";
import { formatMoney, formatTimestamp } from "./formatters";

const field =
  <Key extends keyof CustomerRow>(key: Key, format?: (value: CustomerRow[Key]) => string) =>
  ({ data }: ValueGetterParams<GridRowData>) => {
    if (data?.slot.kind !== "row") return "";
    const value = data.slot.row[key];
    return format ? format(value) : value;
  };

const COLUMN_COUNT = 9;

export const COLUMNS: ColDef<GridRowData>[] = [
  {
    colId: "id",
    headerName: "Customer",
    width: 140,
    // Placeholder rows span every column from this one, so it stays first.
    lockPosition: "left",
    valueGetter: field("id"),
    cellRenderer: SlotCell,
    colSpan: ({ data }) => (data?.slot.kind === "row" ? 1 : COLUMN_COUNT),
  },
  { colId: "name", headerName: "Name", flex: 1, minWidth: 130, valueGetter: field("name") },
  { colId: "email", headerName: "Email", flex: 1.4, minWidth: 200, valueGetter: field("email") },
  { colId: "region", headerName: "Region", width: 80, valueGetter: field("region") },
  { colId: "status", headerName: "Status", width: 100, cellRenderer: StatusCell },
  { colId: "plan", headerName: "Plan", width: 100, valueGetter: field("plan") },
  {
    colId: "orders",
    headerName: "Orders",
    width: 80,
    type: "rightAligned",
    cellClass: "font-mono",
    valueGetter: field("orders"),
  },
  {
    colId: "totalSpend",
    headerName: "Total spend",
    width: 125,
    type: "rightAligned",
    cellClass: "font-mono",
    valueGetter: field("totalSpend", formatMoney),
  },
  {
    colId: "createdAt",
    headerName: "Created (UTC)",
    width: 185,
    cellClass: "font-mono text-fg-muted",
    valueGetter: field("createdAt", formatTimestamp),
  },
];

export const DEFAULT_COLUMN: ColDef<GridRowData> = {
  sortable: false,
  resizable: true,
};
