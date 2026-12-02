import type { Change, Chunk, ChunkSource, CustomerRow, Direction, Session } from "contracts";

export type LoadMode = "http" | "tunnel";

export type ChunkStatus = "loading" | "ready" | "retrying" | "failed" | "evicted";

export type ChunkErrorCode = "timeout" | "expired" | "network";

export interface LoadRequest {
  chunkId: string;
  cursor: string;
  direction: Direction;
  limit: number;
  /** Tunnel: keep streaming the following chunks. Ignored over HTTP. */
  follow: boolean;
}

export interface ChunkArrival {
  chunkId: string;
  cursor: string;
  direction: Direction;
  /** Pushed by the tunnel without a request for it. */
  streamed: boolean;
  chunk: Chunk;
}

export interface ChunkFailure {
  chunkId: string;
  cursor?: string;
  code: ChunkErrorCode;
}

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface TransportHandlers {
  onChunk: (arrival: ChunkArrival) => void;
  onChunkError: (failure: ChunkFailure) => void;
  onChange: (change: Change) => void;
  onStatus: (status: ConnectionStatus) => void;
  /** The connection was lost with its session (tunnel only): the client opens a new one. */
  onSessionLost: () => void;
}

export interface Transport {
  mode: LoadMode;
  open: () => Promise<Session>;
  load: (request: LoadRequest) => void;
  ackChunk: (chunkId: string) => void;
  ackRevision: (revision: number) => void;
  close: () => void;
}

export type CreateTransport = (handlers: TransportHandlers) => Transport;

export interface ChunkState {
  id: string;
  cursor: string;
  direction: Direction;
  status: ChunkStatus;
  attempt: number;
  retryAt?: number;
  /** Held while ready; dropped on eviction. */
  rows?: CustomerRow[];
  /** Ids the chunk covered when it was last loaded, so placeholders keep their count. */
  ids?: string[];
  nextCursor?: string | null;
  hasMore?: boolean;
  source?: ChunkSource;
  durationMs?: number;
  lastViewedAt: number;
  acked: boolean;
}

export type Slot =
  | { kind: "row"; key: string; row: CustomerRow; chunkId?: string }
  | { kind: "gap" | "evicted"; key: string; chunkId: string }
  | { kind: "failed"; key: string; chunkId: string; retryAt?: number; attempt: number }
  | { kind: "frontier"; key: string; edge: "top" | "bottom"; waiting: boolean };

export type SessionPhase = "opening" | "open" | "rebasing" | "error";

export interface GridCounters {
  requests: number;
  /** Chunks received, including the ones the tunnel streamed without a request. */
  chunks: number;
  redisHits: number;
  retries: number;
  evictions: number;
  rebases: number;
  changesApplied: number;
}

export interface GridSnapshot {
  slots: readonly Slot[];
  phase: SessionPhase;
  connection: ConnectionStatus;
  session: Session | null;
  loadedRows: number;
  cachedRows: number;
  cacheRows: number;
  lastChunk: { id: string; source: ChunkSource; durationMs: number } | null;
  counters: GridCounters;
  /** Live inserts above the viewport since the visitor last looked at the top. */
  newRowsAbove: number;
  /** Rows added (or removed, negative) above the row being read; the grid moves its offset by it. */
  shiftedAbove: number;
  scrollRequest: { seq: number; index: number };
  /** Plain-language status for the live region. */
  announcement: string;
}

export interface GridClientOptions {
  createTransport: CreateTransport;
  cacheRows: number;
  onUpdate: (snapshot: GridSnapshot) => void;
  random?: () => number;
  now?: () => number;
  chunkSize?: number;
  prefetchRows?: number;
}

export interface GridClient {
  start: () => void;
  setViewport: (first: number, last: number) => void;
  setCacheRows: (cacheRows: number) => void;
  scrollToTop: () => void;
  retryChunk: (chunkId: string) => void;
  destroy: () => void;
  snapshot: () => GridSnapshot;
}

export interface SlotInput {
  chunks: readonly ChunkState[];
  liveRows: readonly CustomerRow[];
  versions: ReadonlyMap<string, CustomerRow>;
  tombstones: ReadonlySet<string>;
  headCursor: string | null;
  headLoading: boolean;
  viewportLast: number;
}
