"use client";

import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface SegmentedTabsProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/** Equal-width segmented control with a sliding indicator driven by CSS variables. */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedTabsProps<T>) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const style = {
    "--tab-count": options.length,
    "--tab-index": index,
  } as CSSProperties;

  return (
    <div role="group" aria-label={ariaLabel} className={cn("segmented", className)} style={style}>
      <span className="segmented-indicator" aria-hidden="true" />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className="segmented-tab"
          >
            <span>{option.label}</span>
            {typeof option.count === "number" ? (
              <span className="rounded-full bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] px-1.5 text-caption font-bold tabular-nums">
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
