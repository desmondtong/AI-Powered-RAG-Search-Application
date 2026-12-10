import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupSources, primaryHref } from "./listGroups";
import { toStageView } from "./stage";
import type { SourceSummary } from "./types";

const R1 = "11111111-1111-4111-8111-111111111111";
const R2 = "22222222-2222-4222-8222-222222222222";

function source(id: string, status: string, overrides: Partial<SourceSummary> = {}): SourceSummary {
  const actions: Record<string, string[]> = { draft: ["review", "parse"], approved: ["index"], indexed: ["review", "parse"], failed: ["retry"] };
  return { id, file_name: `${id}.docx`, status, actions: actions[status] ?? [], ...overrides };
}

describe("experience list groups", () => {
  const sources = [
    source("a", "indexed", { active_revision_id: R1, latest_approved_revision_id: R1, active_version_number: 1, latest_approved_version_number: 1 }),
    source("b", "draft", { latest_draft_revision_id: R2 }),
    source("c", "parsing"),
    source("d", "failed", { failure: { stage: "parsing", message: "Model failed.", recoverable_action: "retry-parse" } }),
    source("e", "approved", { latest_approved_revision_id: R1, latest_approved_version_number: 1 }),
  ];

  it("puts waiting files first, then running ones, then indexed ones, keeping list order", () => {
    const groups = groupSources(sources);
    assert.deepEqual(
      groups.map((group) => [group.id, group.items.map((item) => item.source.id)]),
      [
        ["needs-you", ["b", "d", "e"]],
        ["in-progress", ["c"]],
        ["indexed", ["a"]],
      ],
    );
  });

  it("gives each group exactly one helper sentence", () => {
    for (const group of groupSources(sources)) assert.match(group.helper, /^[A-Z][^.]*\.$/);
  });

  it("does not point at a button beside each file, which phones put under the text (F17)", () => {
    const needsYou = groupSources(sources).find((group) => group.id === "needs-you");
    assert.equal(needsYou?.helper, "Each file is waiting on you.");
    for (const group of groupSources(sources)) assert.doesNotMatch(group.helper, /beside/);
  });

  it("sends review actions straight to the workspace", () => {
    const draft = sources[1];
    assert.equal(primaryHref(draft, toStageView(draft)), "/experience/b?review=1");
    const approved = sources[4];
    assert.equal(primaryHref(approved, toStageView(approved)), "/experience/e");
  });
});
