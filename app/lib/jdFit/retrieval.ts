import {
  readActiveApprovedContent,
  readApprovedExperiencePassages,
  readApprovedRevisionContent,
  searchApprovedExperienceEvidenceHybrid,
  type ActiveApprovedContentRow,
  type ApprovedExperienceSearchResult,
  type ApprovedExperienceRef,
  type ApprovedRevisionContentRow,
} from "../experience/approvedSearch";
import {
  JD_FIT_MATCHES_PER_REQUIREMENT,
  JD_FIT_MATCH_THRESHOLD,
  JD_FIT_RETRIEVAL_CONCURRENCY,
  JD_FIT_SEARCH_DEPTH,
} from "./config";
import { attachCitationLabels, experienceKeyOf, type EvidenceRecord, type SelectedExperience } from "./context";
import { JdFitError, type JdFitRequirement } from "./contracts";
import { scopeOf, type WorkspaceContext } from "../workspace";
import type { JdFitDeadline } from "./generation";

/** Retrieval options JD-fit may pass. There is deliberately no source list: every eligible source is searched. */
export interface JdFitSearchOptions {
  matchCount: number;
  matchThreshold: number;
  /** The requirement's key terms for the keyword side of hybrid search; empty means vector ranking only. */
  keyTerms: string[];
  /** Candidates per side before fusion. */
  searchDepth: number;
}

export type JdFitSearch = (query: string, options: JdFitSearchOptions) => Promise<ApprovedExperienceSearchResult[]>;

/** Calls the ingestion-owned hybrid approved-search helper unchanged, without `sourceIds`, in one workspace. */
export function approvedEvidenceSearch(workspace: WorkspaceContext): JdFitSearch {
  return (query, options) =>
    searchApprovedExperienceEvidenceHybrid(query, {
      matchCount: options.matchCount,
      keyTerms: options.keyTerms,
      candidateDepth: options.searchDepth,
      workspace: scopeOf(workspace),
    });
}

export interface RequirementEvidence {
  requirement_id: string;
  hits: ApprovedExperienceSearchResult[];
}

export interface RetrieveRequirementEvidenceInput {
  requirements: JdFitRequirement[];
  deadline: JdFitDeadline;
  search: JdFitSearch;
  matchCount?: number;
  matchThreshold?: number;
  searchDepth?: number;
  concurrency?: number;
}

export async function mapWithConcurrency<T, R>(items: T[], limit: number, worker: (item: T, index: number) => Promise<R>) {
  const results = new Array<R>(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

/** One approved-search lookup per requirement, at most `concurrency` at a time, within the overall deadline. */
export async function retrieveRequirementEvidence(input: RetrieveRequirementEvidenceInput): Promise<RequirementEvidence[]> {
  const search = input.search;
  const options = {
    matchCount: input.matchCount ?? JD_FIT_MATCHES_PER_REQUIREMENT,
    matchThreshold: input.matchThreshold ?? JD_FIT_MATCH_THRESHOLD,
    searchDepth: input.searchDepth ?? JD_FIT_SEARCH_DEPTH,
  };

  return mapWithConcurrency(input.requirements, input.concurrency ?? JD_FIT_RETRIEVAL_CONCURRENCY, async (requirement) => {
    try {
      const hits = await input.deadline.race(search(requirement.retrieval_query, { ...options, keyTerms: [...requirement.key_terms] }), "retrieval");
      return { requirement_id: requirement.requirement_id, hits };
    } catch (error) {
      if (error instanceof JdFitError) {
        throw error;
      }
      throw new JdFitError("retrieval-failed", "Approved experience evidence could not be searched.", 502, {
        requirement_id: requirement.requirement_id,
      });
    }
  });
}

/** Reads every active passage of the given experiences; a stale experience returns nothing. */
export type JdFitPassageRead = (experiences: ApprovedExperienceRef[]) => Promise<ApprovedExperienceSearchResult[]>;

/** Calls the ingestion-owned passage read helper unchanged, in one workspace. */
export function approvedExperiencePassageRead(workspace: WorkspaceContext): JdFitPassageRead {
  return (experiences) => readApprovedExperiencePassages(experiences, { workspace: scopeOf(workspace) });
}

/**
 * Expands the selected experiences in one read within the deadline. Passages are grouped by experience key in the
 * order the read returns them; an experience the read does not return is stale and maps to no passages.
 */
export async function expandSelectedExperiences(
  selected: ReadonlyMap<string, SelectedExperience[]>,
  deadline: JdFitDeadline,
  read: JdFitPassageRead,
): Promise<Map<string, ApprovedExperienceSearchResult[]>> {
  const refs = new Map<string, ApprovedExperienceRef>();
  for (const experiences of selected.values()) {
    for (const experience of experiences) {
      if (!refs.has(experience.key)) refs.set(experience.key, { revision_id: experience.revision_id, logical_experience_id: experience.logical_experience_id });
    }
  }
  const byKey = new Map<string, ApprovedExperienceSearchResult[]>([...refs.keys()].map((key) => [key, []]));
  if (refs.size === 0) return byKey;
  let passages: ApprovedExperienceSearchResult[];
  try {
    passages = await deadline.race(read([...refs.values()]), "experience-read");
  } catch (error) {
    if (error instanceof JdFitError) throw error;
    throw new JdFitError("retrieval-failed", "Approved experience evidence could not be read.", 502, { stage: "experience-read" });
  }
  for (const passage of passages) {
    byKey.get(experienceKeyOf(passage))?.push(passage);
  }
  return byKey;
}

/** Reads the approved content of every active indexed source, for computed facts (design D4). */
export type JdFitActiveContentRead = () => Promise<ActiveApprovedContentRow[]>;

/** Calls the ingestion-owned active content read unchanged, in one workspace. JD-fit passes no source selection. */
export function approvedActiveContentRead(workspace: WorkspaceContext): JdFitActiveContentRead {
  return () => readActiveApprovedContent({ workspace: scopeOf(workspace) });
}

/** Reads active approved content within the deadline; a failed read fails the evaluation as a retrieval error. */
export async function readFactRecords(deadline: JdFitDeadline, read: JdFitActiveContentRead) {
  try {
    return await deadline.race(read(), "facts-read");
  } catch (error) {
    if (error instanceof JdFitError) throw error;
    throw new JdFitError("retrieval-failed", "Approved experience records could not be read.", 502, { stage: "facts-read" });
  }
}

/** Read-only lookup of approved content for revisions retrieval already returned. */
export type JdFitLabelLookup = (revisionIds: string[], sourceIds: string[]) => Promise<ApprovedRevisionContentRow[]>;

/** Calls the ingestion-owned read helper unchanged, in one workspace. */
export function approvedRevisionLabelLookup(workspace: WorkspaceContext): JdFitLabelLookup {
  return (revisionIds, sourceIds) => readApprovedRevisionContent(revisionIds, sourceIds, { workspace: scopeOf(workspace) });
}

export interface ResolveCitationLabelsInput {
  evidence: EvidenceRecord[];
  deadline: JdFitDeadline;
  lookup: JdFitLabelLookup;
}

/**
 * Labels context evidence with experience title, type and evidence kinds from the cited revisions' approved content,
 * in one lookup scoped to the retrieved revision and source IDs. A failed lookup leaves every citation unlabelled and
 * the report still returns; only the overall deadline is allowed to stop the evaluation.
 */
export async function resolveCitationLabels(input: ResolveCitationLabelsInput): Promise<{ resolved: boolean }> {
  if (input.evidence.length === 0) return { resolved: true };
  const lookup = input.lookup;
  const revisionIds = [...new Set(input.evidence.map((record) => record.hit.revision_id))];
  const sourceIds = [...new Set(input.evidence.map((record) => record.hit.source_id))];
  let rows: ApprovedRevisionContentRow[];
  try {
    rows = await input.deadline.race(lookup(revisionIds, sourceIds), "citation-labels");
  } catch (error) {
    if (error instanceof JdFitError && error.code === "deadline-exceeded") {
      throw error;
    }
    rows = [];
  }
  attachCitationLabels(input.evidence, rows);
  return { resolved: rows.length > 0 };
}
