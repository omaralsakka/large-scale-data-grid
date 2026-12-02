import { cn } from "../utils/cn";
import type { SlotCellProps } from "./types";
import { STATUS_CLASS } from "./utils/statusClass";

export const StatusCell = ({ data }: SlotCellProps) => {
  if (data?.slot.kind !== "row") return null;
  const { status } = data.slot.row;
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-micro uppercase", STATUS_CLASS[status])}>
      {status}
    </span>
  );
};
