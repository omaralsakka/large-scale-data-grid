import { create } from "zustand";
import { createGridClient } from "../client/createGridClient";
import type { GridClient, GridSnapshot } from "../client/types";
import type { GridStoreState, TransportFactories } from "../types";
import { fetchFaults, fetchLive, patchFaults, postLive } from "../utils/adminApi";

const DEFAULT_CACHE_ROWS = 2000;

export const EMPTY_SNAPSHOT: GridSnapshot = {
  slots: [],
  phase: "opening",
  connection: "connecting",
  session: null,
  loadedRows: 0,
  cachedRows: 0,
  cacheRows: DEFAULT_CACHE_ROWS,
  lastChunk: null,
  counters: {
    requests: 0,
    chunks: 0,
    redisHits: 0,
    retries: 0,
    evictions: 0,
    rebases: 0,
    changesApplied: 0,
  },
  newRowsAbove: 0,
  shiftedAbove: 0,
  scrollRequest: { seq: 0, index: 0 },
  announcement: "",
};

/** The grid page's state: toolbar settings plus the latest snapshot of the grid client. */
export const createGridStore = (transports: TransportFactories) =>
  create<GridStoreState>()((set, get) => {
    let client: GridClient | null = null;

    const launch = () => {
      client?.destroy();
      const { mode, cacheRows } = get();
      client = createGridClient({
        createTransport: transports[mode],
        cacheRows,
        onUpdate: (snapshot) => set({ snapshot }),
      });
      client.start();
    };

    return {
      mode: "http",
      cacheRows: DEFAULT_CACHE_ROWS,
      liveIntervalMs: 0,
      faults: null,
      snapshot: EMPTY_SNAPSHOT,
      start: () => {
        launch();
        void fetchFaults()
          .then((faults) => set({ faults }))
          .catch(() => set({ faults: null }));
        void fetchLive()
          .then((live) => {
            if (live) set({ liveIntervalMs: live.intervalMs });
          })
          .catch(() => undefined);
      },
      stop: () => {
        client?.destroy();
        client = null;
      },
      reset: () => {
        set({ snapshot: { ...EMPTY_SNAPSHOT, cacheRows: get().cacheRows } });
        launch();
      },
      setMode: (mode) => {
        if (mode === get().mode) return;
        set({ mode, snapshot: { ...EMPTY_SNAPSHOT, cacheRows: get().cacheRows } });
        launch();
      },
      setCacheRows: (cacheRows) => {
        set({ cacheRows });
        client?.setCacheRows(cacheRows);
      },
      setLiveInterval: async (intervalMs) => {
        const live = await postLive(intervalMs);
        set({ liveIntervalMs: live.intervalMs });
      },
      setFaults: async (patch) => {
        set({ faults: await patchFaults(patch) });
      },
      scrollToTop: () => client?.scrollToTop(),
      retryChunk: (chunkId) => client?.retryChunk(chunkId),
      reportViewport: (first, last) => client?.setViewport(first, last),
    };
  });
