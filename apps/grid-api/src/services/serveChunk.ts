import { EVENTS } from "contracts";
import { readChunk, touchSession } from "query";
import type { ChunkOutcome, ChunkRequest, ServeChunkContext } from "../types.ts";
import { sleep } from "../utils/sleep.ts";

/** One chunk for one session, shared by the HTTP route and the tunnel. */
export const serveChunk = async (
  { deps, log }: ServeChunkContext,
  { sessionId, cursor, direction, limit, chunkId }: ChunkRequest,
): Promise<ChunkOutcome> => {
  log.info({ event: EVENTS.chunkRequest, sessionId, chunkId, direction, limit }, "chunk requested");

  const session = await touchSession(deps.db, sessionId, deps.sessionTtlMs);
  if (!session) {
    log.info({ event: EVENTS.sessionExpired, sessionId }, "session expired");
    return { status: "expired" };
  }

  if (deps.faults.shouldTimeOut()) {
    await sleep(deps.chunkTimeoutDelayMs);
    log.warn(
      { event: EVENTS.chunkFailed, sessionId, chunkId, reason: "timeout" },
      "chunk timed out",
    );
    return { status: "timeout" };
  }

  const chunk = await readChunk({
    db: deps.db,
    cache: deps.cache,
    revision: session.revision,
    cursor,
    direction,
    limit,
  });
  log.info(
    {
      event: chunk.source === "redis" ? EVENTS.cacheHit : EVENTS.cacheMiss,
      sessionId,
      chunkId,
      rows: chunk.rows.length,
      durationMs: chunk.durationMs,
    },
    `chunk from ${chunk.source}`,
  );
  return { status: "ok", chunk };
};
