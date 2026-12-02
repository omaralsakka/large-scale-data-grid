import { encodeCursor, type Chunk, type CustomerRow, type Session } from "contracts";
import type { ChunkState } from "../../client/types";

const EPOCH = Date.UTC(2026, 10, 29, 9);

/** Customer `index` of a newest-first list: a higher index is older. */
export const makeRow = (index: number, overrides: Partial<CustomerRow> = {}): CustomerRow => ({
  id: `CUS-${String(1_000_000 - index).padStart(7, "0")}`,
  name: `Customer ${index}`,
  email: `customer${index}@example.test`,
  region: "EU",
  status: "active",
  plan: "Pro",
  orders: index % 40,
  totalSpend: index * 1250,
  createdAt: EPOCH - index * 47_000,
  version: 1,
  ...overrides,
});

export const makeRows = (from: number, count: number) =>
  [...Array(count).keys()].map((offset) => makeRow(from + offset));

export const makeChunk = (rows: CustomerRow[], overrides: Partial<Chunk> = {}): Chunk => {
  const last = rows.at(-1);
  return {
    rows,
    nextCursor: last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    hasMore: true,
    source: "postgres",
    durationMs: 4,
    ...overrides,
  };
};

export const makeSession = (overrides: Partial<Session> = {}): Session => ({
  sessionId: "session-1",
  revision: 10,
  expiresAt: EPOCH + 300_000,
  estimatedTotal: 1_000_000,
  ...overrides,
});

export const makeChunkState = (overrides: Partial<ChunkState> = {}): ChunkState => ({
  id: "c1",
  cursor: "start",
  direction: "after",
  status: "loading",
  attempt: 0,
  lastViewedAt: 0,
  acked: false,
  ...overrides,
});
