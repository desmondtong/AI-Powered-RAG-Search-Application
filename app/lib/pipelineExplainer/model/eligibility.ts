/**
 * What search can see (`match_approved_experience_chunks_hybrid` eligibility): only chunks reachable from a live
 * file through its active indexed revision. Four scenarios show what leaves the chain.
 */
export type EligibilityScenario = "live" | "new-draft" | "superseded" | "deleted";

export interface EligibilityRevision {
  id: string;
  label: string;
  status: "indexed" | "draft" | "superseded";
  active: boolean;
  chunks: string[];
}

export interface EligibilityState {
  fileDeleted: boolean;
  revisions: EligibilityRevision[];
  searchable: string[];
}

const V1_CHUNKS = ["v1 · chunk 1", "v1 · chunk 2", "v1 · chunk 3"];
const V2_CHUNKS = ["v2 · chunk 1", "v2 · chunk 2", "v2 · chunk 3"];

export function eligibility(scenario: EligibilityScenario): EligibilityState {
  const revisions: EligibilityRevision[] = [];
  let fileDeleted = false;
  if (scenario === "live" || scenario === "deleted") {
    revisions.push({ id: "v1", label: "Version 1", status: "indexed", active: true, chunks: V1_CHUNKS });
    fileDeleted = scenario === "deleted";
  } else if (scenario === "new-draft") {
    revisions.push({ id: "v1", label: "Version 1", status: "indexed", active: true, chunks: V1_CHUNKS });
    // A draft has no parents or chunks yet: it is only planned and embedded when it is approved and indexed.
    revisions.push({ id: "v2", label: "Draft of version 2", status: "draft", active: false, chunks: [] });
  } else {
    // Publishing version 2 deletes version 1's parents, and its chunks cascade.
    revisions.push({ id: "v1", label: "Version 1", status: "superseded", active: false, chunks: [] });
    revisions.push({ id: "v2", label: "Version 2", status: "indexed", active: true, chunks: V2_CHUNKS });
  }
  const searchable = fileDeleted ? [] : revisions.filter((revision) => revision.active && revision.status === "indexed").flatMap((revision) => revision.chunks);
  return { fileDeleted, revisions, searchable };
}

/** Whether the running example's version 1 chunks can still be retrieved or cited. */
export function exampleReachable(scenario: EligibilityScenario) {
  return eligibility(scenario).searchable.some((chunk) => chunk.startsWith("v1"));
}
