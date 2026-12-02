import { decodeCursor, type Chunk } from "contracts";
import { performance } from "node:perf_hooks";
import { keysetPage } from "./keysetPage.ts";
import type { ReadChunkInput } from "./types.ts";
import { chunkCacheKey } from "./utils/chunkCacheKey.ts";
import { cursorOf } from "./utils/cursorOf.ts";

const elapsedSince = (startedAt: number) => Math.round((performance.now() - startedAt) * 10) / 10;

/** One chunk: from the Redis chunk cache when it has it, otherwise a PostgreSQL keyset scan. */
export const readChunk = async ({
  db,
  cache,
  revision,
  cursor,
  direction,
  limit,
}: ReadChunkInput): Promise<Chunk> => {
  const startedAt = performance.now();
  const position = decodeCursor(cursor);
  const key = chunkCacheKey(revision, direction, cursor, limit);

  const cached = await cache.get(key);
  if (cached) return { ...cached, source: "redis", durationMs: elapsedSince(startedAt) };

  const page = await keysetPage(db, { revision, position, direction, limit });
  const edge = direction === "after" ? page.rows.at(-1) : page.rows[0];
  const chunk = {
    rows: page.rows,
    hasMore: page.hasMore,
    nextCursor: page.hasMore ? cursorOf(edge) : null,
  };
  await cache.set(key, chunk);
  return { ...chunk, source: "postgres", durationMs: elapsedSince(startedAt) };
};
