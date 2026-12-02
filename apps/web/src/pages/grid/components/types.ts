import type { CustomCellRendererProps } from "ag-grid-react";
import type { ReactNode, RefObject } from "react";
import type { Slot } from "../client/types";

/** One AG Grid row: the slot it stands for. Customer rows keep their object while unchanged. */
export interface GridRowData {
  key: string;
  slot: Slot;
}

export type SlotCellProps = CustomCellRendererProps<GridRowData>;

export interface FailedLineProps {
  chunkId: string;
  attempt: number;
  /** Absent once automatic retries gave up. */
  retryAt?: number;
}

export interface SegmentedOption<Value extends string | number> {
  value: Value;
  label: string;
}

export interface SegmentedControlProps<Value extends string | number> {
  label: string;
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
}

export interface ToolbarButtonProps {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  tone?: "neutral" | "accent";
}

export interface GridScrollOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  /** Bumped by AG Grid once it rendered its body, so listeners can attach. */
  readyKey: number;
}

export interface FaultItem {
  id: string;
  label: string;
  hint: string;
  /** Toggles report their state; actions fire once. */
  checked?: boolean;
  run: () => void;
}
