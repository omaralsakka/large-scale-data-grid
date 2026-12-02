import type { GridApi } from "ag-grid-community";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { ROW_HEIGHT_PX } from "../client/constants";
import type { GridRowData } from "../components/types";
import { useGridStore } from "../store/useGridStore";

/** The element whose `scrollTop` is the rows' pixel offset. */
const bodyOf = (container: HTMLDivElement | null) =>
  container?.querySelector<HTMLDivElement>(
    ".ag-body-vertical-scroll-viewport, .ag-body-viewport",
  ) ?? null;

/** No more rows will arrive below, so a target past the end can never be reached. */
const tailSettled = () =>
  !useGridStore
    .getState()
    .snapshot.slots.some((slot) => slot.kind === "frontier" && slot.edge === "bottom");

/**
 * Keeps the grid's scroll offset in step with the client: reports the visible rows, moves the
 * offset when rows land above the one being read, and honours scroll requests (top, rebase).
 * A request the grid cannot reach yet (its rows are still loading) stays pending, and the
 * viewport is not reported meanwhile, so the client keeps the position it asked for.
 */
export const useGridScroll = (containerRef: RefObject<HTMLDivElement | null>) => {
  const apiRef = useRef<GridApi<GridRowData> | null>(null);
  const frame = useRef<number | null>(null);
  const appliedShift = useRef(0);
  const appliedSeq = useRef(0);
  const pendingIndex = useRef<number | null>(null);

  const report = useCallback(() => {
    if (frame.current !== null || pendingIndex.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const api = apiRef.current;
      if (!api || api.isDestroyed() || pendingIndex.current !== null) return;
      const { top, bottom } = api.getVerticalPixelRange();
      const first = Math.floor(top / ROW_HEIGHT_PX);
      const last = Math.max(first, Math.ceil(bottom / ROW_HEIGHT_PX) - 1);
      useGridStore.getState().reportViewport(first, last);
    });
  }, []);

  const align = useCallback(() => {
    const api = apiRef.current;
    if (!api || api.isDestroyed()) return;
    const { shiftedAbove, scrollRequest } = useGridStore.getState().snapshot;
    const body = bodyOf(containerRef.current);

    if (scrollRequest.seq !== appliedSeq.current) {
      appliedSeq.current = scrollRequest.seq;
      appliedShift.current = shiftedAbove;
      pendingIndex.current = scrollRequest.index;
    }
    const delta = shiftedAbove - appliedShift.current;
    appliedShift.current = shiftedAbove;
    if (pendingIndex.current !== null) pendingIndex.current += delta;
    else if (delta !== 0 && body) body.scrollTop += delta * ROW_HEIGHT_PX;

    const target = pendingIndex.current;
    if (target !== null) {
      api.ensureIndexVisible(target, "top");
      const reached =
        Math.abs(api.getVerticalPixelRange().top - target * ROW_HEIGHT_PX) < ROW_HEIGHT_PX;
      const atEnd = !body || body.scrollTop >= body.scrollHeight - body.clientHeight - 1;
      if (reached || (atEnd && tailSettled())) pendingIndex.current = null;
    }
    report();
  }, [containerRef, report]);

  const alignNextFrame = useCallback(() => {
    requestAnimationFrame(align);
  }, [align]);

  // "Scroll to top" changes no rows, so it does not wait for a model update.
  useEffect(
    () =>
      useGridStore.subscribe((state, previous) => {
        if (state.snapshot.scrollRequest.seq !== previous.snapshot.scrollRequest.seq)
          alignNextFrame();
      }),
    [alignNextFrame],
  );

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  const onGridReady = useCallback(
    ({ api }: { api: GridApi<GridRowData> }) => {
      apiRef.current = api;
      const { shiftedAbove, scrollRequest } = useGridStore.getState().snapshot;
      appliedShift.current = shiftedAbove;
      appliedSeq.current = scrollRequest.seq;
      report();
    },
    [report],
  );

  return { onGridReady, onModelUpdated: alignNextFrame, onBodyScroll: report };
};
