import type { Change, Chunk, Direction, FaultPatch, Faults } from "contracts";
import type { Db } from "db";
import type { FastifyBaseLogger, FastifyServerOptions } from "fastify";
import type { ChunkCache } from "query";

export interface FaultState {
  get: () => Faults;
  patch: (patch: Omit<FaultPatch, "expireSessions">) => Faults;
  /** Whether this chunk request should time out; consumes `chunkTimeoutNext`. */
  shouldTimeOut: () => boolean;
}

export interface FeedListener {
  onChange: (change: Change) => void;
  /** The relay stopped: drop the connection or pause delivery. */
  onRelayDown: () => void;
  /** The relay is back: catch up from the change log. */
  onRelayUp: () => void;
}

export interface ChangeFeed {
  subscribe: (listener: FeedListener) => () => void;
  /** Called with every change the projector publishes. */
  publish: (change: Change) => void;
  setRelayDown: (down: boolean) => void;
  isRelayDown: () => boolean;
}

export interface ApiDeps {
  db: Db;
  cache: ChunkCache;
  feed: ChangeFeed;
  faults: FaultState;
  enableFaults: boolean;
  sessionTtlMs: number;
  chunkTimeoutDelayMs: number;
  logger?: FastifyServerOptions["logger"];
}

export interface ChunkRequest {
  sessionId: string;
  cursor: string;
  direction: Direction;
  limit: number;
  chunkId?: string;
}

export type ChunkOutcome =
  { status: "ok"; chunk: Chunk } | { status: "expired" } | { status: "timeout" };

export interface ServeChunkContext {
  deps: ApiDeps;
  log: FastifyBaseLogger;
}

export interface StreamPosition {
  cursor: string;
  direction: Direction;
  limit: number;
}
