import { ChevronDown, Zap } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useGridStore } from "../store/useGridStore";
import { cn } from "../utils/cn";
import type { FaultItem } from "./types";

const TIMEOUT_RATE = 0.3;

/** The demo's fault switches. Hidden when the stack runs without `ENABLE_FAULTS`. */
export const FaultMenu = () => {
  const faults = useGridStore((state) => state.faults);
  const setFaults = useGridStore((state) => state.setFaults);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !rootRef.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!faults) return null;

  const items: FaultItem[] = [
    {
      id: "next",
      label: "Time out the next chunk",
      hint: "One 504, then automatic retry",
      run: () => void setFaults({ chunkTimeoutNext: true }),
    },
    {
      id: "rate",
      label: `Time out ${TIMEOUT_RATE * 100}% of chunks`,
      hint: "Retries with jittered backoff",
      checked: faults.chunkTimeoutRate > 0,
      run: () =>
        void setFaults({ chunkTimeoutRate: faults.chunkTimeoutRate > 0 ? 0 : TIMEOUT_RATE }),
    },
    {
      id: "redis",
      label: "Redis down",
      hint: "Every chunk reads PostgreSQL",
      checked: faults.redisDown,
      run: () => void setFaults({ redisDown: !faults.redisDown }),
    },
    {
      id: "relay",
      label: "Relay down",
      hint: "Live changes pause, then catch up",
      checked: faults.relayDown,
      run: () => void setFaults({ relayDown: !faults.relayDown }),
    },
    {
      id: "expire",
      label: "Expire all sessions",
      hint: "The next chunk rebases the grid on a new snapshot",
      run: () => void setFaults({ expireSessions: true }),
    },
  ];
  const active = items.filter((item) => item.checked).length;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-label transition-colors focus-visible:outline-2 focus-visible:outline-accent",
          active > 0
            ? "border-warn/50 bg-warn/15 text-warn"
            : "border-line bg-raised text-fg-muted hover:bg-raised-hover hover:text-fg",
        )}
      >
        <Zap aria-hidden className="size-3.5" />
        Faults{active > 0 ? ` (${active})` : ""}
        <ChevronDown aria-hidden className="size-3" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Faults"
          className="absolute top-full right-0 z-10 mt-1 w-72 rounded-md border border-line-strong bg-panel p-1 shadow-xl"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
              aria-checked={item.checked}
              onClick={() => {
                item.run();
                if (item.checked === undefined) setOpen(false);
              }}
              className="flex w-full items-start gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span
                aria-hidden
                className={cn(
                  "mt-1 size-2 shrink-0 rounded-full",
                  item.checked
                    ? "bg-warn"
                    : item.checked === undefined
                      ? "bg-accent"
                      : "bg-line-strong",
                )}
              />
              <span className="flex flex-col">
                <span className="text-label text-fg">{item.label}</span>
                <span className="text-caption text-fg-subtle">{item.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
