import type { Chunk, CursorPosition, CustomerRow, Direction } from "contracts";
import type { Db } from "db";
import type { Redis } from "ioredis";

export interface KeysetInput {
  /** Snapshot revision: rows inserted later or deleted earlier are not part of it. */
  revision: number;
  /** `null` reads from the top. */
  position: CursorPosition | null;
  direction: Direction;
  limit: number;
}

export interface KeysetPage {
  /** Newest first. */
  rows: CustomerRow[];
  hasMore: boolean;
}

export type CachedChunk = Pick<Chunk, "rows" | "nextCursor" | "hasMore">;

export interface ChunkCacheOptions {
  ttlSeconds?: number;
  /** Fault switch: behave as if Redis were unreachable. */
  isDown?: () => boolean;
  onError?: (error: unknown) => void;
}

export interface ChunkCache {
  get: (key: string) => Promise<CachedChunk | null>;
  set: (key: string, chunk: CachedChunk) => Promise<void>;
}

export interface ReadChunkInput {
  db: Db;
  cache: ChunkCache;
  revision: number;
  cursor: string;
  direction: Direction;
  limit: number;
}

export interface OpenSessionOptions {
  ttlMs: number;
}

export interface StoredSession {
  sessionId: string;
  revision: number;
  expiresAt: number;
}

export type RedisClient = Redis;
