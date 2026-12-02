import {
  CellStyleModule,
  ClientSideRowModelModule,
  RowStyleModule,
  ScrollApiModule,
  type Module,
} from "ag-grid-community";

/** Community modules only, and only the ones the grid uses. */
export const GRID_MODULES: Module[] = [
  ClientSideRowModelModule,
  RowStyleModule,
  CellStyleModule,
  ScrollApiModule,
];
