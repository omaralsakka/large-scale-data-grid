import { describe, expect, it } from "vitest";
import type { SlotInput } from "../../client/types";
import { buildSlots } from "../../client/utils/buildSlots";
import { makeChunkState, makeRow, makeRows } from "../mocks/factories";

const input = (overrides: Partial<SlotInput> = {}): SlotInput => ({
  chunks: [],
  liveRows: [],
  versions: new Map(),
  tombstones: new Set(),
  headCursor: null,
  headLoading: false,
  viewportLast: 0,
  ...overrides,
});

describe("buildSlots", () => {
  it("shows a loading row while the first chunk is on its way", () => {
    const slots = buildSlots(input({ chunks: [makeChunkState()] }));

    expect(slots).toEqual([
      { kind: "frontier", key: "frontier-bottom", edge: "bottom", waiting: true },
    ]);
  });

  it("lists live inserts first, then chunk rows, then the loading row while more exist", () => {
    const rows = makeRows(0, 3);
    const live = makeRow(-1);
    const slots = buildSlots(
      input({
        liveRows: [live],
        chunks: [
          makeChunkState({ status: "ready", rows, ids: rows.map((row) => row.id), hasMore: true }),
        ],
      }),
    );

    expect(slots.map((slot) => slot.key)).toEqual([
      live.id,
      ...rows.map((row) => row.id),
      "frontier-bottom",
    ]);
  });

  it("keeps an evicted chunk's height with placeholders, minus rows deleted since", () => {
    const ids = makeRows(0, 4).map((row) => row.id);
    const slots = buildSlots(
      input({
        chunks: [makeChunkState({ status: "evicted", ids, hasMore: false })],
        tombstones: new Set([ids[1] ?? ""]),
      }),
    );

    expect(slots.map((slot) => slot.kind)).toEqual(["evicted", "evicted", "evicted"]);
  });

  it("shows the newest known version and drops deleted rows", () => {
    const rows = makeRows(0, 3);
    const [first, second] = rows;
    const newer = { ...makeRow(0), name: "Renamed", version: 2 };
    const slots = buildSlots(
      input({
        chunks: [
          makeChunkState({ status: "ready", rows, ids: rows.map((row) => row.id), hasMore: false }),
        ],
        versions: new Map([[newer.id, newer]]),
        tombstones: new Set([second?.id ?? ""]),
      }),
    );

    expect(slots).toHaveLength(2);
    expect(slots[0]).toMatchObject({ kind: "row", key: first?.id, row: { name: "Renamed" } });
  });

  it("marks a failing chunk on its first row and keeps the rest as gaps", () => {
    const ids = makeRows(0, 3).map((row) => row.id);
    const slots = buildSlots(
      input({
        chunks: [
          makeChunkState({ status: "retrying", ids, attempt: 2, retryAt: 5000, hasMore: false }),
        ],
      }),
    );

    expect(slots.map((slot) => slot.kind)).toEqual(["failed", "gap", "gap"]);
    expect(slots[0]).toMatchObject({ attempt: 2, retryAt: 5000 });
  });

  it("adds the top loading row when newer rows exist above a rebased snapshot", () => {
    const slots = buildSlots(
      input({ headCursor: "cursor", headLoading: true, chunks: [makeChunkState()] }),
    );

    expect(slots[0]).toEqual({ kind: "frontier", key: "frontier-top", edge: "top", waiting: true });
  });
});
