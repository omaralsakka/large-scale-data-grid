import { LIVE_INTERVALS_MS, type LiveInterval } from "contracts";
import { ArrowUp, ArrowUpToLine, RefreshCcw } from "lucide-react";
import type { LoadMode } from "../client/types";
import { useGridStore } from "../store/useGridStore";
import type { CacheRows } from "../types";
import { formatCount } from "../utils/formatCount";
import { FaultMenu } from "./FaultMenu";
import { GridStats } from "./GridStats";
import { SegmentedControl } from "./SegmentedControl";
import { ToolbarButton } from "./ToolbarButton";
import type { SegmentedOption } from "./types";

const MODE_OPTIONS: SegmentedOption<LoadMode>[] = [
  { value: "http", label: "HTTP" },
  { value: "tunnel", label: "WebSocket" },
];

const LIVE_OPTIONS: SegmentedOption<LiveInterval>[] = LIVE_INTERVALS_MS.map((value) => ({
  value,
  label: value === 0 ? "Off" : `${value / 1000}s`,
}));

const CACHE_OPTIONS: SegmentedOption<CacheRows>[] = [500, 2000, 5000].map((value) => ({
  value: value as CacheRows,
  label: formatCount(value),
}));

/** The thin control strip above the table. */
export const Toolbar = () => {
  const mode = useGridStore((state) => state.mode);
  const cacheRows = useGridStore((state) => state.cacheRows);
  const liveIntervalMs = useGridStore((state) => state.liveIntervalMs);
  const faultsAvailable = useGridStore((state) => state.faults !== null);
  const newRowsAbove = useGridStore((state) => state.snapshot.newRowsAbove);
  const announcement = useGridStore((state) => state.snapshot.announcement);
  const { setMode, setCacheRows, setLiveInterval, scrollToTop, reset } = useGridStore.getState();

  return (
    <header className="flex flex-col gap-2 rounded-md border border-line bg-panel px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h1 className="text-title text-fg">Customers</h1>
        <SegmentedControl label="Load" options={MODE_OPTIONS} value={mode} onChange={setMode} />
        <SegmentedControl
          label="Live"
          options={LIVE_OPTIONS}
          value={liveIntervalMs}
          onChange={(value) => void setLiveInterval(value)}
          disabled={!faultsAvailable}
        />
        <SegmentedControl
          label="Cache"
          options={CACHE_OPTIONS}
          value={cacheRows}
          onChange={setCacheRows}
        />
        <div className="ml-auto flex items-center gap-2">
          {newRowsAbove > 0 && (
            <ToolbarButton
              tone="accent"
              icon={<ArrowUp className="size-3.5" />}
              label={`${formatCount(newRowsAbove)} new`}
              onClick={scrollToTop}
            />
          )}
          <ToolbarButton
            icon={<ArrowUpToLine className="size-3.5" />}
            label="Top"
            onClick={scrollToTop}
          />
          <ToolbarButton icon={<RefreshCcw className="size-3.5" />} label="Reset" onClick={reset} />
          <FaultMenu />
        </div>
      </div>
      <GridStats />
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </header>
  );
};
