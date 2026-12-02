import { cn } from "../utils/cn";
import type { ToolbarButtonProps } from "./types";

export const ToolbarButton = ({ icon, label, onClick, tone = "neutral" }: ToolbarButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-label transition-colors focus-visible:outline-2 focus-visible:outline-accent",
      tone === "accent"
        ? "border-grid-accent/50 bg-grid-accent/15 text-fg hover:bg-grid-accent/25"
        : "border-line bg-raised text-fg-muted hover:bg-raised-hover hover:text-fg",
    )}
  >
    <span aria-hidden className="flex size-3.5 items-center">
      {icon}
    </span>
    {label}
  </button>
);
