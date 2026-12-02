import type { CustomerRow } from "contracts";
import type { ChunkState, Slot, SlotInput } from "../types";

const placeholders = (
  chunk: ChunkState,
  ids: readonly string[],
  tombstones: ReadonlySet<string>,
) => {
  const count = ids.filter((id) => !tombstones.has(id)).length;
  const failing = chunk.status === "retrying" || chunk.status === "failed";
  const kind = chunk.status === "evicted" ? "evicted" : "gap";
  const slots: Slot[] = [];
  for (let ordinal = 0; ordinal < count; ordinal += 1) {
    const key = `${chunk.id}:${ordinal}`;
    slots.push(
      failing && ordinal === 0
        ? { kind: "failed", key, chunkId: chunk.id, retryAt: chunk.retryAt, attempt: chunk.attempt }
        : { kind, key, chunkId: chunk.id },
    );
  }
  return slots;
};

/**
 * The ordered list the grid renders: live inserts on top, then each chunk's rows, or placeholders
 * that keep a chunk's height while it is evicted, refetching or failing, then the loading row.
 * Deleted customers never come back, and every row shows its newest known version.
 */
export const buildSlots = ({
  chunks,
  liveRows,
  versions,
  tombstones,
  headCursor,
  headLoading,
  viewportLast,
}: SlotInput): Slot[] => {
  const slots: Slot[] = [];
  const seen = new Set<string>();

  const pushRow = (row: CustomerRow, chunkId?: string) => {
    if (tombstones.has(row.id) || seen.has(row.id)) return;
    seen.add(row.id);
    const latest = versions.get(row.id);
    const shown = latest && latest.version > row.version ? latest : row;
    slots.push({ kind: "row", key: row.id, row: shown, chunkId });
  };

  for (const row of liveRows) pushRow(row);
  if (headCursor)
    slots.push({ kind: "frontier", key: "frontier-top", edge: "top", waiting: headLoading });

  for (const chunk of chunks) {
    if (chunk.status === "ready" && chunk.rows) {
      for (const row of chunk.rows) pushRow(row, chunk.id);
    } else if (chunk.ids) {
      slots.push(...placeholders(chunk, chunk.ids, tombstones));
    } else if (chunk.status === "retrying" || chunk.status === "failed") {
      slots.push({
        kind: "failed",
        key: `${chunk.id}:failed`,
        chunkId: chunk.id,
        retryAt: chunk.retryAt,
        attempt: chunk.attempt,
      });
    } else {
      slots.push({
        kind: "frontier",
        key: "frontier-bottom",
        edge: "bottom",
        waiting: viewportLast >= slots.length,
      });
    }
  }

  const last = chunks.at(-1);
  const tailWaits =
    !last || ((last.status === "ready" || last.status === "evicted") && last.hasMore);
  if (tailWaits)
    slots.push({
      kind: "frontier",
      key: "frontier-bottom",
      edge: "bottom",
      waiting: viewportLast >= slots.length,
    });
  return slots;
};
