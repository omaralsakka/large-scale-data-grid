import type { Slot } from "../../client/types";
import type { GridRowData } from "../types";

/** What makes a placeholder look different; customer rows compare by row object. */
const signature = (slot: Slot) => {
  switch (slot.kind) {
    case "row":
      return slot.row;
    case "failed":
      return `failed:${slot.attempt}:${slot.retryAt ?? "manual"}`;
    case "frontier":
      return `frontier:${slot.edge}:${slot.waiting}`;
    default:
      return slot.kind;
  }
};

/**
 * Slots → AG Grid rows. A row keeps its object while its slot looks the same, so AG Grid only
 * refreshes rows that changed.
 */
export const createSlotsToRows = () => {
  let previous = new Map<string, { sig: unknown; data: GridRowData }>();
  return (slots: readonly Slot[]): GridRowData[] => {
    const next = new Map<string, { sig: unknown; data: GridRowData }>();
    const rows = slots.map((slot) => {
      const sig = signature(slot);
      const kept = previous.get(slot.key);
      const data = kept && kept.sig === sig ? kept.data : { key: slot.key, slot };
      next.set(slot.key, { sig, data });
      return data;
    });
    previous = next;
    return rows;
  };
};
