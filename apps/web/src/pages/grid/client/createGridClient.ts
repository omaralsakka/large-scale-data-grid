import {
  CHUNK_SIZE,
  encodeCursor,
  START_CURSOR,
  type Change,
  type CustomerRow,
  type Direction,
  type Session,
} from "contracts";
import { MAX_AUTO_ATTEMPTS, PREFETCH_ROWS, RECONNECT_MS } from "./constants";
import type {
  ChunkArrival,
  ChunkFailure,
  ChunkState,
  ConnectionStatus,
  GridClient,
  GridClientOptions,
  GridCounters,
  GridSnapshot,
  SessionPhase,
  Slot,
  Transport,
} from "./types";
import { buildSlots } from "./utils/buildSlots";
import { retryDelay } from "./utils/retryDelay";

const sourceName = (source: "redis" | "postgres") => (source === "redis" ? "Redis" : "PostgreSQL");

/**
 * The browser side of the grid: it owns chunks, cursors, retries, the bounded row cache, live
 * changes and the scroll anchor, and turns them into the slot list AG Grid renders. Transports
 * (HTTP + SSE, or the WebSocket tunnel) only move bytes.
 */
export const createGridClient = ({
  createTransport,
  cacheRows: initialCacheRows,
  onUpdate,
  random = Math.random,
  now = Date.now,
  chunkSize = CHUNK_SIZE,
  prefetchRows = PREFETCH_ROWS,
}: GridClientOptions): GridClient => {
  let transport: Transport | null = null;
  let destroyed = false;
  let cacheRows = initialCacheRows;
  let chunkSeq = 0;
  let session: Session | null = null;
  let phase: SessionPhase = "opening";
  let connection: ConnectionStatus = "connecting";
  let chunks: ChunkState[] = [];
  let liveRows: CustomerRow[] = [];
  const versions = new Map<string, CustomerRow>();
  const tombstones = new Set<string>();
  let headCursor: string | null = null;
  let headLoadingId: string | null = null;
  let headRetryAt = 0;
  let appliedRevision = 0;
  let viewport = { first: 0, last: 0 };
  let anchor: { key: string; offset: number } | null = null;
  let shiftedAbove = 0;
  let newRowsAbove = 0;
  let scrollRequest = { seq: 0, index: 0 };
  let streaming = false;
  let lastChunk: GridSnapshot["lastChunk"] = null;
  let announcement = "Opening a session…";
  const counters: GridCounters = {
    requests: 0,
    chunks: 0,
    redisHits: 0,
    retries: 0,
    evictions: 0,
    rebases: 0,
    changesApplied: 0,
  };
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let slots: Slot[] = [];

  const isTunnel = () => transport?.mode === "tunnel";
  const findChunk = (id: string) => chunks.find((chunk) => chunk.id === id);
  const nextChunkId = () => {
    chunkSeq += 1;
    return `c${chunkSeq}`;
  };

  const later = (delayMs: number, task: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!destroyed) task();
    }, delayMs);
    timers.add(timer);
  };

  const clearTimers = () => {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  };

  /** The first slot in view that stays put when rows land around it; loading rows move, so never those. */
  const anchorAt = (first: number) => {
    const end = Math.min(slots.length - 1, Math.max(first, viewport.last));
    for (let index = first; index <= end; index += 1) {
      const slot = slots[index];
      if (slot && slot.kind !== "frontier") return { key: slot.key, offset: index - first };
    }
    return null;
  };

  const rebuild = () => {
    slots = buildSlots({
      chunks,
      liveRows,
      versions,
      tombstones,
      headCursor,
      headLoading: headLoadingId !== null,
      viewportLast: viewport.last,
    });
    if (anchor && viewport.first > 0) {
      const { key, offset } = anchor;
      const index = slots.findIndex((slot) => slot.key === key);
      const delta = index - offset - viewport.first;
      if (index >= 0 && delta !== 0) {
        shiftedAbove += delta;
        viewport = { first: viewport.first + delta, last: viewport.last + delta };
      }
    }
    anchor = anchorAt(viewport.first);
  };

  const chunkIdsInView = (margin: number) => {
    const ids = new Set<string>();
    const end = Math.min(slots.length - 1, viewport.last + margin);
    for (let index = Math.max(0, viewport.first - margin); index <= end; index += 1) {
      const slot = slots[index];
      if (slot && "chunkId" in slot && slot.chunkId) ids.add(slot.chunkId);
    }
    return ids;
  };

  const request = (chunk: ChunkState, follow: boolean) => {
    counters.requests += 1;
    transport?.load({
      chunkId: chunk.id,
      cursor: chunk.cursor,
      direction: chunk.direction,
      limit: chunkSize,
      follow,
    });
  };

  const newChunk = (id: string, cursor: string, direction: Direction): ChunkState => ({
    id,
    cursor,
    direction,
    status: "loading",
    attempt: 0,
    lastViewedAt: now(),
    acked: false,
  });

  const requestTail = (cursor: string) => {
    const chunk = newChunk(nextChunkId(), cursor, "after");
    chunks.push(chunk);
    streaming = isTunnel();
    request(chunk, isTunnel());
  };

  const ensureLoads = () => {
    if (!session || phase !== "open" || !transport) return false;
    let changed = false;

    const last = chunks.at(-1);
    const nearTail = viewport.last >= slots.length - 1 - prefetchRows;
    if (
      last &&
      (last.status === "ready" || last.status === "evicted") &&
      last.hasMore &&
      last.nextCursor
    ) {
      if (nearTail && !streaming) {
        requestTail(last.nextCursor);
        changed = true;
      }
    }

    const headIndex = slots.findIndex((slot) => slot.key === "frontier-top");
    if (
      headCursor &&
      !headLoadingId &&
      headIndex >= 0 &&
      viewport.first <= headIndex + prefetchRows &&
      now() >= headRetryAt
    ) {
      headLoadingId = nextChunkId();
      counters.requests += 1;
      transport.load({
        chunkId: headLoadingId,
        cursor: headCursor,
        direction: "before",
        limit: chunkSize,
        follow: false,
      });
      changed = true;
    }

    for (const id of chunkIdsInView(Math.ceil(chunkSize / 2))) {
      const chunk = findChunk(id);
      if (chunk?.status === "evicted") {
        chunk.status = "loading";
        request(chunk, false);
        changed = true;
      }
    }
    return changed;
  };

  const evict = () => {
    let cached = chunks.reduce(
      (total, chunk) => total + (chunk.status === "ready" ? (chunk.rows?.length ?? 0) : 0),
      0,
    );
    if (cached <= cacheRows) return false;
    const protectedIds = chunkIdsInView(chunkSize);
    const candidates = chunks
      .filter((chunk) => chunk.status === "ready" && !protectedIds.has(chunk.id))
      .sort((left, right) => left.lastViewedAt - right.lastViewedAt);
    let changed = false;
    for (const chunk of candidates) {
      if (cached <= cacheRows) break;
      cached -= chunk.rows?.length ?? 0;
      chunk.status = "evicted";
      chunk.rows = undefined;
      counters.evictions += 1;
      announcement = `Chunk ${chunk.id} evicted from the cache; it reloads by its cursor when you scroll back`;
      changed = true;
    }
    return changed;
  };

  const ackVisible = () => {
    if (!isTunnel()) return;
    for (const id of chunkIdsInView(0)) {
      const chunk = findChunk(id);
      if (chunk && chunk.status === "ready" && !chunk.acked) {
        chunk.acked = true;
        transport?.ackChunk(id);
      }
    }
  };

  const snapshot = (): GridSnapshot => ({
    slots,
    phase,
    connection,
    session,
    loadedRows: slots.filter((slot) => slot.kind !== "frontier").length,
    cachedRows: chunks.reduce(
      (total, chunk) => total + (chunk.status === "ready" ? (chunk.rows?.length ?? 0) : 0),
      0,
    ),
    cacheRows,
    lastChunk,
    counters: { ...counters },
    newRowsAbove,
    shiftedAbove,
    scrollRequest,
    announcement,
  });

  const refresh = (dirty = true) => {
    if (destroyed) return;
    if (dirty) rebuild();
    const loaded = ensureLoads();
    const evicted = evict();
    if (loaded || evicted) rebuild();
    ackVisible();
    onUpdate(snapshot());
  };

  const retry = (id: string) => {
    const chunk = findChunk(id);
    if (!chunk || (chunk.status !== "retrying" && chunk.status !== "failed")) return;
    const isTail = chunk === chunks.at(-1) && !chunk.ids;
    chunk.status = "loading";
    chunk.retryAt = undefined;
    counters.retries += 1;
    announcement = `Retrying chunk ${id} with the same cursor`;
    if (isTail) streaming = isTunnel();
    request(chunk, isTail && isTunnel());
    refresh();
  };

  const firstChunk = (cursor: string) => {
    chunks = [];
    requestTail(cursor);
  };

  const openSession = async () => {
    if (!transport) throw new Error("No transport");
    const opened = await transport.open();
    session = opened;
    appliedRevision = opened.revision;
    return opened;
  };

  const start = () => {
    phase = "opening";
    openSession()
      .then(() => {
        phase = "open";
        announcement = "Session open · loading the first chunk";
        firstChunk(START_CURSOR);
        refresh();
      })
      .catch(() => {
        phase = "error";
        announcement = "Could not reach the grid API · retrying";
        refresh();
        later(RECONNECT_MS, start);
      });
    refresh();
  };

  const firstVisibleRow = () => {
    for (let index = viewport.first; index < slots.length; index += 1) {
      const slot = slots[index];
      if (slot?.kind === "row") return slot.row;
    }
    return undefined;
  };

  const rebase = () => {
    if (phase === "rebasing") return;
    const reading = firstVisibleRow();
    const span = viewport.last - viewport.first;
    phase = "rebasing";
    counters.rebases += 1;
    clearTimers();
    announcement = "Snapshot expired · reopening around the row you were reading";
    refresh();

    openSession()
      .then(() => {
        liveRows = [];
        versions.clear();
        headLoadingId = null;
        headRetryAt = 0;
        streaming = false;
        newRowsAbove = 0;
        anchor = null;
        phase = "open";
        if (reading) {
          const position = { createdAt: reading.createdAt, id: reading.id };
          headCursor = encodeCursor(position);
          firstChunk(encodeCursor({ ...position, inclusive: true }));
          viewport = { first: 1, last: 1 + span };
          scrollRequest = { seq: scrollRequest.seq + 1, index: 1 };
        } else {
          headCursor = null;
          firstChunk(START_CURSOR);
        }
        announcement = "New session open · reloading around your row";
        refresh();
      })
      .catch(() => {
        phase = "error";
        announcement = "Could not reopen the session · retrying";
        refresh();
        later(RECONNECT_MS, () => {
          phase = "open";
          rebase();
        });
      });
  };

  const onChunk = ({ chunkId, cursor, direction, streamed, chunk: arrived }: ChunkArrival) => {
    let chunk = findChunk(chunkId);
    if (!chunk && direction === "before" && chunkId === headLoadingId) {
      chunk = newChunk(chunkId, cursor, "before");
      chunks.unshift(chunk);
      headLoadingId = null;
      headCursor = arrived.hasMore ? arrived.nextCursor : null;
    } else if (!chunk && streamed) {
      const last = chunks.at(-1);
      if (!last || last.nextCursor !== cursor) return;
      chunk = newChunk(chunkId, cursor, "after");
      chunks.push(chunk);
    }
    if (!chunk) return;

    chunk.status = "ready";
    chunk.rows = arrived.rows;
    chunk.ids = arrived.rows.map((row) => row.id);
    chunk.nextCursor = arrived.nextCursor;
    chunk.hasMore = arrived.hasMore;
    chunk.source = arrived.source;
    chunk.durationMs = arrived.durationMs;
    chunk.attempt = 0;
    chunk.retryAt = undefined;
    chunk.lastViewedAt = now();
    chunk.acked = false;
    if (chunk === chunks.at(-1) && !arrived.hasMore) streaming = false;
    counters.chunks += 1;
    if (arrived.source === "redis") counters.redisHits += 1;
    lastChunk = { id: chunk.id, source: arrived.source, durationMs: arrived.durationMs };
    announcement = `Loaded ${arrived.rows.length} rows (chunk ${chunk.id}) from ${sourceName(arrived.source)}`;
    refresh();
  };

  const onChunkError = ({ chunkId, cursor, code }: ChunkFailure) => {
    if (code === "expired") {
      rebase();
      return;
    }
    if (chunkId === headLoadingId) {
      headLoadingId = null;
      const delay = retryDelay(1, random);
      headRetryAt = now() + delay;
      later(delay, () => refresh(false));
      refresh();
      return;
    }
    let chunk = findChunk(chunkId);
    if (!chunk && cursor) {
      const last = chunks.at(-1);
      if (!last || last.nextCursor !== cursor) return;
      chunk = newChunk(chunkId, cursor, "after");
      chunks.push(chunk);
    }
    if (!chunk) return;
    if (chunk === chunks.at(-1)) streaming = false;

    chunk.attempt += 1;
    if (chunk.attempt <= MAX_AUTO_ATTEMPTS) {
      const delay = retryDelay(chunk.attempt, random);
      chunk.status = "retrying";
      chunk.retryAt = now() + delay;
      const failedId = chunk.id;
      later(delay, () => retry(failedId));
      announcement = `Chunk ${chunk.id} failed · retrying in ${Math.ceil(delay / 1000)} s with the same cursor`;
    } else {
      chunk.status = "failed";
      chunk.retryAt = undefined;
      announcement = `Chunk ${chunk.id} failed ${MAX_AUTO_ATTEMPTS} times · retry it from the grid`;
    }
    refresh();
  };

  const onChange = (change: Change) => {
    if (!session || phase !== "open" || change.revision <= appliedRevision) return;
    appliedRevision = change.revision;
    transport?.ackRevision(change.revision);
    counters.changesApplied += 1;

    if (change.kind === "insert" && change.row) {
      const row = change.row;
      if (!tombstones.has(row.id) && !liveRows.some((live) => live.id === row.id)) {
        liveRows = [row, ...liveRows];
        if (viewport.first > 0) newRowsAbove += 1;
        announcement =
          viewport.first > 0 ? `${newRowsAbove} new rows above` : `New customer ${row.name}`;
      }
    } else if (change.kind === "update" && change.row) {
      const known = versions.get(change.id);
      if (!known || known.version < change.row.version) versions.set(change.id, change.row);
    } else if (change.kind === "delete") {
      tombstones.add(change.id);
      liveRows = liveRows.filter((live) => live.id !== change.id);
    }
    refresh();
  };

  return {
    start: () => {
      transport = createTransport({
        onChunk,
        onChunkError,
        onChange,
        onStatus: (status) => {
          connection = status;
          refresh(false);
        },
        onSessionLost: () => {
          if (phase === "open") later(RECONNECT_MS, rebase);
        },
      });
      start();
    },
    setViewport: (first, last) => {
      viewport = { first, last };
      anchor = anchorAt(first);
      if (first === 0) newRowsAbove = 0;
      const viewed = now();
      for (const id of chunkIdsInView(0)) {
        const chunk = findChunk(id);
        if (chunk) chunk.lastViewedAt = viewed;
      }
      const waitingBefore = slots.at(-1)?.kind === "frontier";
      refresh(waitingBefore);
    },
    setCacheRows: (next) => {
      cacheRows = next;
      refresh(false);
    },
    scrollToTop: () => {
      newRowsAbove = 0;
      scrollRequest = { seq: scrollRequest.seq + 1, index: 0 };
      viewport = { first: 0, last: viewport.last - viewport.first };
      anchor = null;
      refresh(false);
    },
    retryChunk: (id) => {
      const chunk = findChunk(id);
      if (!chunk) return;
      chunk.attempt = 0;
      retry(id);
    },
    destroy: () => {
      destroyed = true;
      clearTimers();
      transport?.close();
    },
    snapshot,
  };
};
