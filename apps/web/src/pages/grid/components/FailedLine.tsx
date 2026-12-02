import { RotateCw, TriangleAlert } from "lucide-react";
import { useCountdown } from "../hooks/useCountdown";
import { useGridStore } from "../store/useGridStore";
import type { FailedLineProps } from "./types";

/** A chunk that failed to load: its countdown to the next attempt, and a way to retry now. */
export const FailedLine = ({ chunkId, attempt, retryAt }: FailedLineProps) => {
  const retryChunk = useGridStore((state) => state.retryChunk);
  const secondsLeft = useCountdown(retryAt);

  return (
    <div className="flex h-full items-center gap-3 text-body text-bad">
      <TriangleAlert aria-hidden className="size-4 shrink-0" />
      <span>
        {secondsLeft === undefined
          ? `Chunk ${chunkId} failed after ${attempt} attempts.`
          : `Chunk ${chunkId} failed (attempt ${attempt}). Retrying in ${secondsLeft}s.`}
      </span>
      <button
        type="button"
        onClick={() => retryChunk(chunkId)}
        className="inline-flex items-center gap-1 rounded-sm border border-bad/40 px-2 py-0.5 text-label text-fg transition-colors hover:bg-bad/15 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <RotateCw aria-hidden className="size-3" />
        Retry now
      </button>
    </div>
  );
};
