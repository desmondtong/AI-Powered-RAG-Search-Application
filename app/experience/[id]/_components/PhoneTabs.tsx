"use client";

import type { ReactNode } from "react";

/**
 * The tab strip below `lg` (review, and the read-only approved view, F11). Arrow keys move between tabs; each tab
 * controls the panel `${prefix}-panel-${id}`. Wide screens show every panel side by side and hide the strip.
 */
export default function PhoneTabs<T extends string>({
  ids,
  labels,
  label,
  selected,
  prefix,
  onSelect,
  badge,
}: {
  ids: readonly T[];
  labels: Record<T, string>;
  label: string;
  selected: T;
  prefix: string;
  onSelect: (id: T) => void;
  badge?: (id: T) => ReactNode;
}) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 flex gap-1 rounded-panel border border-hairline bg-card p-1 lg:hidden">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`${prefix}-tab-${id}`}
          aria-selected={selected === id}
          aria-controls={`${prefix}-panel-${id}`}
          tabIndex={selected === id ? 0 : -1}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            event.preventDefault();
            const step = event.key === "ArrowRight" ? 1 : -1;
            const next = ids[(ids.indexOf(id) + step + ids.length) % ids.length];
            onSelect(next);
            document.getElementById(`${prefix}-tab-${next}`)?.focus();
          }}
          className={`flex-1 rounded-control px-3 py-2 text-label-md font-semibold ${
            selected === id ? "bg-evidence-wash text-evidence-text" : "text-ink-secondary hover:text-ink"
          }`}
        >
          {labels[id]}
          {badge?.(id)}
        </button>
      ))}
    </div>
  );
}
