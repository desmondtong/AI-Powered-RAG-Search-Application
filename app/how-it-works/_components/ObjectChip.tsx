import type { ReactNode } from "react";
import { RUNNING_MARK, VOCABULARY, type ObjectKind } from "@/app/lib/pipelineExplainer/vocabulary";

const SHAPE_CLASS: Record<string, string> = {
  "document-tab": "rounded-t-control rounded-b-sm border-l-4",
  rounded: "rounded-control",
  frame: "rounded-sm border-dashed",
  card: "rounded-control shadow-raised",
  circle: "rounded-full",
  pill: "rounded-full",
  tag: "rounded-sm border-l-4",
  quote: "rounded-control border-l-4",
};

/**
 * One data object in the page's visual vocabulary: the kind's wash, border, shape and tag, so colour is never the only
 * cue. `running` adds the running-example outline and an "example" tag.
 */
export function ObjectChip({
  kind,
  tag,
  running = false,
  dimmed = false,
  className = "",
  children,
}: {
  kind: ObjectKind;
  tag?: string;
  running?: boolean;
  dimmed?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const treatment = VOCABULARY[kind];
  return (
    <span
      data-kind={kind}
      data-running={running || undefined}
      className={`relative inline-flex min-w-0 items-start gap-1.5 border px-2 py-1 text-body-sm transition-[opacity,background-color,border-color,transform] duration-300 ${treatment.wash} ${treatment.border} ${SHAPE_CLASS[treatment.shape]} ${running ? RUNNING_MARK.ring : ""} ${dimmed ? "opacity-40" : ""} ${className}`}
    >
      <span className={`shrink-0 font-semibold ${treatment.text}`}>{tag ?? treatment.tag}</span>
      {children !== undefined && <span className={`min-w-0 ${kind === "embedding-vector" ? "text-on-cobalt" : "text-ink"}`}>{children}</span>}
      {running && <span className="sr-only"> ({RUNNING_MARK.tag})</span>}
    </span>
  );
}

export function RunningTag() {
  return (
    <span className="ml-1 inline-block rounded-full bg-cobalt px-1.5 text-label-caps uppercase text-on-cobalt">{RUNNING_MARK.tag}</span>
  );
}
