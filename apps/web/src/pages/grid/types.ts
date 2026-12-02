import type { FaultPatch, Faults, LiveInterval } from "contracts";
import type { CreateTransport, GridSnapshot, LoadMode } from "./client/types";

export type CacheRows = 500 | 2000 | 5000;

export interface GridStoreState {
  mode: LoadMode;
  cacheRows: CacheRows;
  liveIntervalMs: LiveInterval;
  /** `null` until loaded, or when the stack runs without `ENABLE_FAULTS`. */
  faults: Faults | null;
  snapshot: GridSnapshot;
  start: () => void;
  stop: () => void;
  reset: () => void;
  setMode: (mode: LoadMode) => void;
  setCacheRows: (cacheRows: CacheRows) => void;
  setLiveInterval: (intervalMs: LiveInterval) => Promise<void>;
  setFaults: (patch: FaultPatch) => Promise<void>;
  scrollToTop: () => void;
  retryChunk: (chunkId: string) => void;
  reportViewport: (first: number, last: number) => void;
}

export type TransportFactories = Record<LoadMode, CreateTransport>;
