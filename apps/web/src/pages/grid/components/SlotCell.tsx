import { FailedLine } from "./FailedLine";
import type { SlotCellProps } from "./types";

const Placeholder = ({ label }: { label: string }) => (
  <div className="flex h-full items-center gap-3 text-body text-fg-subtle">
    <span aria-hidden className="h-2 w-24 animate-pulse rounded-full bg-raised" />
    <span>{label}</span>
  </div>
);

/** The first column: a customer id, or the whole-row placeholder standing in for unloaded rows. */
export const SlotCell = ({ data }: SlotCellProps) => {
  if (!data) return null;
  const { slot } = data;
  switch (slot.kind) {
    case "row":
      return <span className="font-mono text-fg-muted">{slot.row.id}</span>;
    case "gap":
      return <Placeholder label="Loading…" />;
    case "evicted":
      return <Placeholder label="Evicted from the browser cache. Reloads when you scroll here." />;
    case "failed":
      return <FailedLine chunkId={slot.chunkId} attempt={slot.attempt} retryAt={slot.retryAt} />;
    case "frontier":
      return (
        <Placeholder
          label={
            slot.edge === "top"
              ? "Loading newer rows…"
              : slot.waiting
                ? "Loading the next chunk…"
                : "More rows below"
          }
        />
      );
  }
};
