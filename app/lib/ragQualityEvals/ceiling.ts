import { searchApprovedExperienceEvidence, type ApprovedExperienceSearchResult } from "../experience/approvedSearch";
import type { StructuredExperienceExport } from "../experience/contracts";
import { retainedSourceSpan } from "../jdFit/context";
import type { JdFitSearch } from "../jdFit/retrieval";
import { offlineHitForPassage } from "./adapters";
import type { FixtureCorpus } from "./types";

/**
 * Whole-library ceiling (design D7). Evaluation only: production JD-fit never imports this module. Instead of
 * searching, every query gets every approved passage of the evaluated sources in a fixed order, and the context budget
 * is lifted so nothing is trimmed. The same judge then labels the requirements, which bounds what retrieval can reach.
 */
export const CEILING_CONTEXT_CHARACTERS = Number.MAX_SAFE_INTEGER;

/** Upper bound on passages per source when listing a library through approved search. */
const LIBRARY_PASSAGES_PER_SOURCE = 100;

/** Fixed order: file, then logical experience, then block position. */
export function libraryOrder(left: ApprovedExperienceSearchResult, right: ApprovedExperienceSearchResult) {
  const leftSpan = retainedSourceSpan(left);
  const rightSpan = retainedSourceSpan(right);
  return (
    (left.parent?.source_file_name ?? "").localeCompare(right.parent?.source_file_name ?? "") ||
    left.source_id.localeCompare(right.source_id) ||
    left.logical_experience_id.localeCompare(right.logical_experience_id) ||
    (leftSpan?.block_id ?? "").localeCompare(rightSpan?.block_id ?? "", undefined, { numeric: true }) ||
    (leftSpan?.start ?? 0) - (rightSpan?.start ?? 0)
  );
}

/** A search that ignores its query and returns the whole library, listed once and reused for every query. */
export function ceilingSearch(listLibrary: () => Promise<ApprovedExperienceSearchResult[]>): JdFitSearch {
  let library: Promise<ApprovedExperienceSearchResult[]> | null = null;
  return async () => {
    library ??= listLibrary().then((passages) => [...passages].sort(libraryOrder));
    return (await library).map((passage) => structuredClone(passage));
  };
}

/**
 * Lists every approved passage of the given sources through the ingestion-owned approved search, one source at a
 * time so the per-call limit applies per source. The query only orders results; ceiling order is fixed afterwards.
 */
export function liveLibraryLister(sourceIds: readonly string[], search = searchApprovedExperienceEvidence) {
  return async () => {
    const passages: ApprovedExperienceSearchResult[] = [];
    for (const sourceId of sourceIds) {
      passages.push(...(await search("professional experience evidence", { sourceIds: [sourceId], matchCount: LIBRARY_PASSAGES_PER_SOURCE, matchThreshold: -1 })));
    }
    return passages;
  };
}

/** Offline library: every passage a fixture names (scripted search results, expected evidence and distractors). */
export function offlineLibraryLister(corpora: ReadonlyArray<{ corpus: FixtureCorpus; activeExport: StructuredExperienceExport }>) {
  return async () => {
    const passages: ApprovedExperienceSearchResult[] = [];
    for (const { corpus, activeExport } of corpora) {
      const fixture = corpus.fixture;
      const named = new Set([
        ...Object.values(fixture.offline.search).flat(),
        ...Object.values(fixture.expected_evidence).flat(),
        ...Object.values(fixture.distractors).flat(),
      ]);
      for (const passage of named) passages.push(offlineHitForPassage(corpus, activeExport, passage));
    }
    return passages;
  };
}
