import { decodeCursor, encodeCursor, START_CURSOR, type Chunk } from "contracts";
import type { Db } from "db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createChunkCache } from "../../chunkCache.ts";
import { readChunk } from "../../readChunk.ts";
import type { ChunkCache, RedisClient } from "../../types.ts";
import { projectInsert, SEEDED_ROWS, startQueryStack } from "../mocks/queryHarness.ts";

let db: Db;
let redis: RedisClient;
let stop: () => Promise<void>;
let redisDown = false;
let cache: ChunkCache;

beforeAll(async () => {
  ({ db, redis, stop } = await startQueryStack());
  cache = createChunkCache(redis, { isDown: () => redisDown });
});

afterAll(async () => {
  await stop();
});

const read = (cursor: string, revision = 0, direction: "after" | "before" = "after") =>
  readChunk({ db, cache, revision, cursor, direction, limit: 100 });

const readAll = async (revision: number) => {
  const ids: string[] = [];
  let cursor: string | null = START_CURSOR;
  while (cursor) {
    const chunk: Chunk = await read(cursor, revision);
    ids.push(...chunk.rows.map((row) => row.id));
    cursor = chunk.nextCursor;
  }
  return ids;
};

describe("readChunk", () => {
  it("pages through every row exactly once, newest first", async () => {
    const ids = await readAll(0);

    expect(ids).toHaveLength(SEEDED_ROWS);
    expect(new Set(ids).size).toBe(SEEDED_ROWS);
    expect(ids[0]).toBe("cus_00001000");
    expect(ids.at(-1)).toBe("cus_00000001");
  });

  it("answers a repeated chunk from Redis, and from PostgreSQL while Redis is down", async () => {
    const first = await read(START_CURSOR);
    const again = await read(START_CURSOR);
    redisDown = true;
    const withoutRedis = await read(START_CURSOR);
    redisDown = false;

    expect(again.source).toBe("redis");
    expect(again.rows).toEqual(first.rows);
    expect(withoutRedis.source).toBe("postgres");
  });

  it("keeps a session's snapshot: later inserts only appear in a newer revision", async () => {
    await projectInsert(db, 1, "cus_live_0001", new Date("2026-12-01T10:00:00.000Z"));

    const oldSnapshot = await read(START_CURSOR, 0);
    const newSnapshot = await read(START_CURSOR, 1);

    expect(oldSnapshot.rows[0]?.id).toBe("cus_00001000");
    expect(newSnapshot.rows[0]?.id).toBe("cus_live_0001");
  });

  it("reads newer rows before a cursor, and from an inclusive anchor", async () => {
    const first = await read(START_CURSOR);
    const anchor = first.rows[50];
    if (!anchor) throw new Error("seed too small");
    const position = { createdAt: anchor.createdAt, id: anchor.id };

    const newer = await read(encodeCursor(position), 0, "before");
    const fromAnchor = await read(encodeCursor({ ...position, inclusive: true }), 0);

    expect(newer.rows.map((row) => row.id)).toEqual(first.rows.slice(0, 50).map((row) => row.id));
    expect(newer.hasMore).toBe(false);
    expect(fromAnchor.rows[0]?.id).toBe(anchor.id);
    expect(decodeCursor(first.nextCursor ?? START_CURSOR)?.id).toBe(first.rows.at(-1)?.id);
  });
});
