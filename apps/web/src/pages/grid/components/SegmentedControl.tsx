import { cn } from "../utils/cn";
import type { SegmentedControlProps } from "./types";

export const SegmentedControl = <Value extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps<Value>) => (
  <div className="flex items-center gap-2">
    <span className="text-micro text-fg-subtle uppercase">{label}</span>
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-md border border-line bg-panel p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-sm px-2 py-0.5 text-label text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50",
            option.value === value && "bg-seg-on text-fg",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  </div>
);
