import { EVENTS, type ParsedClientFrame, type ServerFrame } from "contracts";
import type { FastifyBaseLogger } from "fastify";
import { changesSince, openSession } from "query";
import type { ApiDeps, ChunkRequest, StreamPosition } from "../types.ts";
import { serveChunk } from "./serveChunk.ts";

interface TunnelOptions {
  deps: ApiDeps;
  log: FastifyBaseLogger;
  send: (frame: ServerFrame) => void;
  isOpen: () => boolean;
}

/**
 * Mode B: one WebSocket per grid. Frames are handled one at a time, in order. After a
 * `LOAD { follow: true }` the server keeps streaming the next chunk while fewer than `window`
 * chunks wait for a `CHUNK_ACK`, so the browser rarely reaches the loading row.
 */
export const createTunnel = ({ deps, log, send, isOpen }: TunnelOptions) => {
  let sessionId: string | null = null;
  let window = 1;
  let stream: StreamPosition | null = null;
  let streamSeq = 0;
  let lastSentRevision = 0;
  const unacked = new Set<string>();
  let queue = Promise.resolve();

  const sendChange = (revision: number, frame: ServerFrame) => {
    if (revision <= lastSentRevision || !isOpen()) return;
    lastSentRevision = revision;
    send(frame);
  };

  const catchUp = async () => {
    for (const change of await changesSince(deps.db, lastSentRevision))
      sendChange(change.revision, { type: "CHANGE", change });
  };

  const unsubscribe = deps.feed.subscribe({
    onChange: (change) => {
      if (sessionId) sendChange(change.revision, { type: "CHANGE", change });
    },
    onRelayDown: () => undefined,
    onRelayUp: () => {
      if (sessionId) enqueue(catchUp);
    },
  });

  const load = async (request: ChunkRequest, streamed: boolean) => {
    const outcome = await serveChunk({ deps, log }, request);
    const chunkId = request.chunkId ?? "";
    if (outcome.status === "expired") {
      stream = null;
      send({
        type: "ERROR",
        chunkId,
        cursor: request.cursor,
        code: "session_expired",
        message: "Snapshot expired.",
      });
      return null;
    }
    if (outcome.status === "timeout") {
      stream = null;
      send({
        type: "ERROR",
        chunkId,
        cursor: request.cursor,
        code: "chunk_timeout",
        message: "Chunk timed out.",
      });
      return null;
    }
    unacked.add(chunkId);
    send({
      type: "CHUNK",
      chunkId,
      cursor: request.cursor,
      direction: request.direction,
      streamed,
      chunk: outcome.chunk,
    });
    return outcome.chunk;
  };

  const pump = async () => {
    while (stream && sessionId && isOpen() && unacked.size < window) {
      const position: StreamPosition = stream;
      streamSeq += 1;
      const chunk = await load({ sessionId, chunkId: `s${streamSeq}`, ...position }, true);
      if (!chunk) return;
      stream = chunk.nextCursor ? { ...position, cursor: chunk.nextCursor } : null;
    }
  };

  const handle = async (frame: ParsedClientFrame) => {
    switch (frame.type) {
      case "OPEN": {
        const session = await openSession(deps.db, { ttlMs: deps.sessionTtlMs });
        log.info({ event: EVENTS.tunnelReady, ...session, window: frame.window }, "tunnel ready");
        sessionId = session.sessionId;
        window = frame.window;
        stream = null;
        unacked.clear();
        lastSentRevision = session.revision;
        send({ type: "READY", session });
        if (!deps.feed.isRelayDown()) await catchUp();
        return;
      }
      case "LOAD": {
        if (!sessionId) {
          send({
            type: "ERROR",
            chunkId: frame.chunkId,
            code: "no_session",
            message: "Send OPEN first.",
          });
          return;
        }
        const { chunkId, cursor, direction, limit, follow } = frame;
        const chunk = await load({ sessionId, chunkId, cursor, direction, limit }, false);
        if (chunk && follow) {
          stream = chunk.nextCursor ? { cursor: chunk.nextCursor, direction, limit } : null;
          await pump();
        }
        return;
      }
      case "CHUNK_ACK":
        unacked.delete(frame.chunkId);
        log.debug({ event: EVENTS.chunkAck, chunkId: frame.chunkId }, "chunk acknowledged");
        await pump();
        return;
      case "ACK":
        return;
    }
  };

  const enqueue = (task: () => Promise<void>) => {
    queue = queue.then(task).catch((error: unknown) => {
      log.error({ err: error }, "tunnel frame failed");
      if (isOpen()) send({ type: "ERROR", code: "internal", message: "Internal error" });
    });
  };

  return {
    receive: (frame: ParsedClientFrame) => enqueue(() => handle(frame)),
    close: () => {
      stream = null;
      unsubscribe();
    },
  };
};
