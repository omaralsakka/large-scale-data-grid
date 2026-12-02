import { decodeCursor, START_CURSOR, type Change } from "contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGridClient } from "../../client/createGridClient";
import type { GridSnapshot, LoadMode } from "../../client/types";
import { createFakeTransport } from "../mocks/fakeTransport";
import { makeChunk, makeRow, makeRows } from "../mocks/factories";

interface SetupOptions {
  mode?: LoadMode;
  cacheRows?: number;
  chunkSize?: number;
  prefetchRows?: number;
}

const setup = ({
  mode = "http",
  cacheRows = 2000,
  chunkSize = 100,
  prefetchRows = 50,
}: SetupOptions = {}) => {
  const fake = createFakeTransport(mode);
  let latest: GridSnapshot | null = null;
  let clock = 0;
  const client = createGridClient({
    createTransport: fake.create,
    cacheRows,
    chunkSize,
    prefetchRows,
    random: () => 0.5,
    now: () => {
      clock += 1;
      return clock;
    },
    onUpdate: (snapshot) => {
      latest = snapshot;
    },
  });
  const view = () => {
    if (!latest) throw new Error("No snapshot yet");
    return latest;
  };
  const deliver = (index: number, rowsFrom: number, count: number, hasMore = true) => {
    const request = fake.loads[index];
    if (!request) throw new Error(`No load #${index}`);
    fake.handlers().onChunk({
      chunkId: request.chunkId,
      cursor: request.cursor,
      direction: request.direction,
      streamed: false,
      chunk: makeChunk(makeRows(rowsFrom, count), { hasMore }),
    });
  };
  return { client, fake, view, deliver };
};

const change = (overrides: Partial<Change>): Change => ({
  revision: 11,
  kind: "insert",
  id: "CUS-9000001",
  row: null,
  at: 0,
  ...overrides,
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createGridClient", () => {
  it("opens a session and loads the first chunk from the start cursor", async () => {
    const { client, fake, view, deliver } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(fake.loads[0]).toMatchObject({
      cursor: START_CURSOR,
      direction: "after",
      limit: 100,
      follow: false,
    });

    deliver(0, 0, 100);

    expect(view().phase).toBe("open");
    expect(view().slots).toHaveLength(101);
    expect(view().slots.at(-1)).toMatchObject({ kind: "frontier", edge: "bottom" });
    expect(fake.loads).toHaveLength(1);
  });

  it("requests the next chunk by cursor when the viewport nears the loading row", async () => {
    const { client, fake, deliver } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    deliver(0, 0, 100);

    client.setViewport(40, 55);

    const lastRow = makeRow(99);
    expect(fake.loads).toHaveLength(2);
    expect(decodeCursor(fake.loads[1]?.cursor ?? "")).toEqual({
      createdAt: lastRow.createdAt,
      id: lastRow.id,
    });
  });

  it("retries a failed chunk with the same cursor after a jittered delay", async () => {
    const { client, fake, view } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    const first = fake.loads[0];
    fake.handlers().onChunkError({ chunkId: first?.chunkId ?? "", code: "timeout" });

    expect(view().slots[0]).toMatchObject({ kind: "failed", attempt: 1 });

    await vi.advanceTimersByTimeAsync(500);

    expect(fake.loads).toHaveLength(2);
    expect(fake.loads[1]?.cursor).toBe(first?.cursor);
    expect(view().counters.retries).toBe(1);
  });

  it("stops retrying after four attempts and waits for a manual retry", async () => {
    const { client, fake, view } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    const chunkId = fake.loads[0]?.chunkId ?? "";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      fake.handlers().onChunkError({ chunkId, code: "timeout" });
      await vi.advanceTimersByTimeAsync(30_000);
    }

    expect(view().slots[0]).toMatchObject({ kind: "failed", attempt: 5 });
    expect(view().slots[0]).not.toHaveProperty("retryAt", expect.any(Number));
    const before = fake.loads.length;

    client.retryChunk(chunkId);

    expect(fake.loads).toHaveLength(before + 1);
  });

  it("rebases on a new session around the row being read when the snapshot expires", async () => {
    const { client, fake, view, deliver } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    deliver(0, 0, 100);
    client.setViewport(10, 25);

    fake.handlers().onChunkError({ chunkId: "c9", code: "expired" });
    await vi.advanceTimersByTimeAsync(0);

    const anchor = makeRow(10);
    const rebased = fake.loads.find(
      (load) => load.direction === "after" && load.cursor !== START_CURSOR,
    );
    expect(fake.sessions).toHaveLength(2);
    expect(decodeCursor(rebased?.cursor ?? "")).toEqual({
      createdAt: anchor.createdAt,
      id: anchor.id,
      inclusive: true,
    });
    expect(fake.loads.some((load) => load.direction === "before")).toBe(true);
    expect(view().scrollRequest.index).toBe(1);
    expect(view().counters.rebases).toBe(1);
  });

  it("puts live inserts on top, and counts them instead of moving the reader", async () => {
    const { client, fake, view, deliver } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    deliver(0, 0, 100);

    const newest = makeRow(-1);
    fake.handlers().onChange(change({ revision: 11, id: newest.id, row: newest }));
    expect(view().slots[0]).toMatchObject({ key: newest.id });
    expect(view().newRowsAbove).toBe(0);

    client.setViewport(20, 35);
    const next = makeRow(-2);
    fake.handlers().onChange(change({ revision: 12, id: next.id, row: next }));
    fake.handlers().onChange(change({ revision: 12, id: "CUS-duplicate", row: makeRow(-3) }));

    expect(view().newRowsAbove).toBe(1);
    expect(view().shiftedAbove).toBe(1);
    expect(view().counters.changesApplied).toBe(2);
  });

  it("evicts the least recently viewed chunk past the cache size and refetches it by cursor", async () => {
    const { client, fake, view, deliver } = setup({
      cacheRows: 100,
      chunkSize: 50,
      prefetchRows: 10,
    });
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    deliver(0, 0, 50);
    client.setViewport(35, 45);
    deliver(1, 50, 50);
    client.setViewport(135, 145);
    deliver(2, 100, 50);

    expect(view().counters.evictions).toBe(1);
    expect(view().slots[0]).toMatchObject({ kind: "evicted", chunkId: "c1" });
    expect(view().slots.filter((slot) => slot.kind === "evicted")).toHaveLength(50);

    client.setViewport(0, 10);

    expect(fake.loads.at(-1)).toMatchObject({ chunkId: "c1", cursor: START_CURSOR });
  });

  it("follows the tunnel's streamed chunks and acknowledges the ones in view", async () => {
    const { client, fake, view, deliver } = setup({ mode: "tunnel" });
    client.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(fake.loads[0]).toMatchObject({ follow: true });

    deliver(0, 0, 100);
    fake.handlers().onChunk({
      chunkId: "s1",
      cursor: makeChunk(makeRows(0, 100)).nextCursor ?? "",
      direction: "after",
      streamed: true,
      chunk: makeChunk(makeRows(100, 100)),
    });

    expect(view().slots[100]).toMatchObject({ kind: "row", chunkId: "s1" });
    expect(fake.chunkAcks).toEqual(["c1"]);
    expect(fake.loads).toHaveLength(1);
  });

  it("closes the transport when destroyed", async () => {
    const { client, fake } = setup();
    client.start();
    await vi.advanceTimersByTimeAsync(0);
    client.destroy();

    expect(fake.isClosed()).toBe(true);
  });
});
