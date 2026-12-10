import { toStageView, type StageView } from "./stage";
import type { SourceSummary } from "./types";

export type ListGroupId = "needs-you" | "in-progress" | "indexed";

export interface ListGroup {
  id: ListGroupId;
  title: string;
  /** One next-step sentence for the whole group, so rows do not repeat it. */
  helper: string;
  items: Array<{ source: SourceSummary; view: StageView }>;
}

const GROUP_COPY: Record<ListGroupId, { title: string; helper: string }> = {
  "needs-you": { title: "Needs you", helper: "Each file is waiting on the button beside it." },
  "in-progress": { title: "In progress", helper: "These finish on their own, so you can leave this page." },
  indexed: { title: "Indexed", helper: "Fit Check searches these files." },
};

const ORDER: ListGroupId[] = ["needs-you", "in-progress", "indexed"];

/** Which group a file belongs to: anything waiting on the user first, then server work, then searchable files. */
export function groupOf(source: SourceSummary, view: StageView = toStageView(source)): ListGroupId {
  if (view.primary || view.tone === "failed" || view.tone === "attention") return "needs-you";
  if (view.steps.every((step) => step.state === "done")) return "indexed";
  return "in-progress";
}

/** Non-empty groups in a fixed order; files keep their list order within a group. */
export function groupSources(sources: readonly SourceSummary[]): ListGroup[] {
  const buckets = new Map<ListGroupId, ListGroup["items"]>(ORDER.map((id) => [id, []]));
  for (const source of sources) {
    const view = toStageView(source);
    buckets.get(groupOf(source, view))!.push({ source, view });
  }
  return ORDER.filter((id) => buckets.get(id)!.length > 0).map((id) => ({ id, ...GROUP_COPY[id], items: buckets.get(id)! }));
}

/** "5 need you · 2 in progress · 2 indexed": the counts of the groups that are present. */
export function groupSummary(groups: readonly ListGroup[]): string {
  return groups
    .map(({ id, items }) => {
      const n = items.length;
      if (id === "needs-you") return `${n} ${n === 1 ? "needs" : "need"} you`;
      if (id === "in-progress") return `${n} in progress`;
      return `${n} indexed`;
    })
    .join(" · ");
}

/** Where a row's primary goes: review actions open the workspace directly instead of the file page's start screen. */
export function primaryHref(source: Pick<SourceSummary, "id">, view: Pick<StageView, "primary">): string {
  if (view.primary?.id === "upload-different") return "/experience";
  if (view.primary?.id === "start-review" || view.primary?.id === "continue-review") return `/experience/${source.id}?review=1`;
  return `/experience/${source.id}`;
}
