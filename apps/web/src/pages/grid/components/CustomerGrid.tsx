import type { GetRowIdParams, RowClassRules } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { useMemo, useRef, useState } from "react";
import { ROW_HEIGHT_PX } from "../client/constants";
import { useGridScroll } from "../hooks/useGridScroll";
import { useGridStore } from "../store/useGridStore";
import type { GridRowData } from "./types";
import { COLUMNS, DEFAULT_COLUMN } from "./utils/columns";
import { GRID_MODULES } from "./utils/gridModules";
import { gridTheme } from "./utils/gridTheme";
import { createSlotsToRows } from "./utils/slotsToRows";

const getRowId = ({ data }: GetRowIdParams<GridRowData>) => data.key;

const ROW_CLASS_RULES: RowClassRules<GridRowData> = {
  "grid-row-placeholder": ({ data }) =>
    data?.slot.kind === "gap" || data?.slot.kind === "evicted" || data?.slot.kind === "frontier",
  "grid-row-failed": ({ data }) => data?.slot.kind === "failed",
};

/** The customers table: AG Grid's client-side row model over the slots the grid client keeps. */
export const CustomerGrid = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const slots = useGridStore((state) => state.snapshot.slots);
  const [toRows] = useState(createSlotsToRows);
  const rows = useMemo(() => toRows(slots), [slots, toRows]);
  const { onGridReady, onModelUpdated, onBodyScroll } = useGridScroll(containerRef);

  return (
    <div ref={containerRef} className="h-[60vh] w-full">
      <AgGridReact<GridRowData>
        theme={gridTheme}
        modules={GRID_MODULES}
        rowData={rows}
        columnDefs={COLUMNS}
        defaultColDef={DEFAULT_COLUMN}
        getRowId={getRowId}
        rowHeight={ROW_HEIGHT_PX}
        rowClassRules={ROW_CLASS_RULES}
        suppressScrollOnNewData
        suppressDragLeaveHidesColumns
        onGridReady={onGridReady}
        onModelUpdated={onModelUpdated}
        onBodyScroll={onBodyScroll}
        onGridSizeChanged={onBodyScroll}
      />
    </div>
  );
};
