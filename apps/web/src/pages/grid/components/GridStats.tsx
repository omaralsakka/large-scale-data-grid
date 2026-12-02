import { useGridStore } from "../store/useGridStore";
import { cn } from "../utils/cn";
import { formatCount } from "../utils/formatCount";

const CONNECTION_CLASS = {
  connecting: "bg-warn",
  open: "bg-ok",
  reconnecting: "bg-warn animate-pulse",
  closed: "bg-bad",
} as const;

/** Counters under the controls: what the grid holds and how the last chunk was served. */
export const GridStats = () => {
  const snapshot = useGridStore((state) => state.snapshot);
  const { session, counters, lastChunk } = snapshot;

  return (
    <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-fg-subtle">
      <div className="flex items-center gap-1.5">
        <dt className="sr-only">Connection</dt>
        <span
          aria-hidden
          className={cn("size-2 rounded-full", CONNECTION_CLASS[snapshot.connection])}
        />
        <dd>{snapshot.phase === "rebasing" ? "rebasing" : snapshot.connection}</dd>
      </div>
      <Stat label="Snapshot" value={session ? `rev ${formatCount(session.revision)}` : "—"} />
      <Stat label="Rows" value={session ? `~${formatCount(session.estimatedTotal)}` : "—"} />
      <Stat label="Loaded" value={formatCount(snapshot.loadedRows)} />
      <Stat
        label="In memory"
        value={`${formatCount(snapshot.cachedRows)} / ${formatCount(snapshot.cacheRows)}`}
      />
      <Stat
        label="Last chunk"
        value={
          lastChunk
            ? `${lastChunk.source === "redis" ? "Redis" : "PostgreSQL"} · ${lastChunk.durationMs} ms`
            : "—"
        }
      />
      <Stat
        label="Chunks"
        value={`${formatCount(counters.chunks)} (${formatCount(counters.redisHits)} from Redis)`}
      />
      <Stat label="Retries" value={formatCount(counters.retries)} />
      <Stat label="Evictions" value={formatCount(counters.evictions)} />
      <Stat label="Rebases" value={formatCount(counters.rebases)} />
      <Stat label="Changes" value={formatCount(counters.changesApplied)} />
    </dl>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center gap-1">
    <dt>{label}</dt>
    <dd className="font-mono text-fg-muted">{value}</dd>
  </div>
);
