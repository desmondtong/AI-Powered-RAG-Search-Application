import type {
  EvidenceMetadata,
  EvidenceSearchResult,
  ParentDocument,
} from "../evidence";
import { createEmbedding } from "../gemini";
import type { WorkspaceScope } from "../workspace";

export interface ApprovedExperienceSearchClient {
  rpc(functionName: string, args: Record<string, unknown>): Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
}

export interface ApprovedExperienceSearchOptions {
  matchCount?: number;
  matchThreshold?: number;
  sourceIds?: string[];
  /** The workspace searched. Search never reaches another workspace's passages. */
  workspace: WorkspaceScope<ApprovedExperienceSearchClient>;
  embed?: (input: string, taskType: "RETRIEVAL_QUERY") => Promise<number[]>;
}

interface ApprovedExperienceSearchRow extends EvidenceSearchResult {
  source_id: string;
  revision_id: string;
  approved_content_hash: string;
  logical_experience_id: string;
  logical_parent_id: string;
  logical_chunk_id: string | null;
  parent_source_document_id: string;
  parent_source_file_name: string;
  parent_source_file_type: string;
  parent_text: string;
  parent_metadata: EvidenceMetadata;
  parent_created_at: string;
  parent_updated_at: string;
}

export interface ApprovedExperienceSearchResult extends EvidenceSearchResult {
  source_id: string;
  revision_id: string;
  approved_content_hash: string;
  logical_experience_id: string;
  logical_parent_id: string;
  logical_chunk_id: string | null;
  parent: ParentDocument;
}

function requireText(value: string, name: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} must be non-empty text.`);
  }
}

function normalizeMatchCount(value: number | undefined) {
  const matchCount = value ?? 10;
  if (!Number.isInteger(matchCount) || matchCount < 1 || matchCount > 100) {
    throw new Error("matchCount must be between 1 and 100.");
  }
  return matchCount;
}

function normalizeMatchThreshold(value: number | undefined) {
  const matchThreshold = value ?? -1;
  if (!Number.isFinite(matchThreshold) || matchThreshold < -1 || matchThreshold > 1) {
    throw new Error("matchThreshold must be between -1 and 1.");
  }
  return matchThreshold;
}

function normalizeSourceIds(sourceIds: string[] | undefined) {
  if (sourceIds === undefined) {
    return null;
  }
  const normalized = sourceIds.map((sourceId) => sourceId.trim());
  if (normalized.some((sourceId) => !sourceId)) {
    throw new Error("sourceIds must contain only non-empty source IDs.");
  }
  return [...new Set(normalized)];
}

function mapApprovedSearchRow(row: ApprovedExperienceSearchRow): ApprovedExperienceSearchResult {
  return {
    id: row.id,
    parent_id: row.parent_id,
    child_text: row.child_text,
    embedding_text: row.embedding_text,
    metadata: row.metadata,
    chunk_index: row.chunk_index,
    similarity: row.similarity,
    source_id: row.source_id,
    revision_id: row.revision_id,
    approved_content_hash: row.approved_content_hash,
    logical_experience_id: row.logical_experience_id,
    logical_parent_id: row.logical_parent_id,
    logical_chunk_id: row.logical_chunk_id,
    parent: {
      id: row.parent_id,
      source_document_id: row.parent_source_document_id,
      source_file_name: row.parent_source_file_name,
      source_file_type: row.parent_source_file_type,
      parent_text: row.parent_text,
      metadata: row.parent_metadata,
      created_at: row.parent_created_at,
      updated_at: row.parent_updated_at,
    },
  };
}

export async function searchApprovedExperienceEvidence(
  query: string,
  options: ApprovedExperienceSearchOptions,
): Promise<ApprovedExperienceSearchResult[]> {
  requireText(query, "query");
  const matchCount = normalizeMatchCount(options.matchCount);
  const matchThreshold = normalizeMatchThreshold(options.matchThreshold);
  const sourceIds = normalizeSourceIds(options.sourceIds);
  if (sourceIds && sourceIds.length === 0) {
    return [];
  }

  const embed = options.embed ?? createEmbedding;
  const embedding = await embed(query.trim(), "RETRIEVAL_QUERY");
  if (!Array.isArray(embedding) || embedding.length !== 1536 || !embedding.every((value) => Number.isFinite(value))) {
    throw new Error("Query embedding must be a finite 1536-dimensional vector.");
  }

  const { data, error } = await options.workspace.client.rpc("match_approved_experience_chunks", {
    p_workspace_id: options.workspace.workspaceId,
    query_embedding: JSON.stringify(embedding),
    match_threshold: matchThreshold,
    match_count: matchCount,
    source_ids: sourceIds,
  });
  if (error) {
    throw new Error(`Failed to search approved experience evidence: ${error.message ?? error.code ?? "unknown error"}`);
  }

  return ((Array.isArray(data) ? data : []) as ApprovedExperienceSearchRow[]).map(mapApprovedSearchRow);
}

export interface ApprovedExperienceHybridSearchOptions {
  /** Exact terms matched as phrases on the keyword side; empty means vector ranking only. */
  keyTerms?: string[];
  /** Results returned after fusion. */
  matchCount?: number;
  /** Candidates taken from each side before fusion. */
  candidateDepth?: number;
  sourceIds?: string[];
  workspace: WorkspaceScope<ApprovedExperienceSearchClient>;
  embed?: (input: string, taskType: "RETRIEVAL_QUERY") => Promise<number[]>;
}

export interface ApprovedExperienceHybridSearchResult extends ApprovedExperienceSearchResult {
  /** Rank on the vector side, or null when the passage came only from keywords. */
  vector_rank: number | null;
  /** Rank on the keyword side, or null when no key term matched. */
  keyword_rank: number | null;
  /** Reciprocal rank fusion score: the sum of 1 / (60 + rank) over the sides that ranked the passage. */
  fused_score: number;
}

const MAX_HYBRID_KEY_TERMS = 10;

function normalizeKeyTerms(keyTerms: string[] | undefined) {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const raw of keyTerms ?? []) {
    if (typeof raw !== "string") throw new Error("keyTerms must contain only text.");
    const term = raw.replace(/\s+/g, " ").trim();
    if (!term || seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    terms.push(term);
  }
  if (terms.length > MAX_HYBRID_KEY_TERMS) throw new Error(`keyTerms must hold at most ${MAX_HYBRID_KEY_TERMS} terms.`);
  return terms;
}

function nullableRank(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * Hybrid approved search (design D2): the vector side ranks the query embedding, the keyword side matches each key
 * term as a phrase over the embedded text, and the two rankings are fused with reciprocal rank fusion. Eligibility is
 * the same as `searchApprovedExperienceEvidence`: active indexed revisions of nondeleted sources only.
 */
export async function searchApprovedExperienceEvidenceHybrid(
  query: string,
  options: ApprovedExperienceHybridSearchOptions,
): Promise<ApprovedExperienceHybridSearchResult[]> {
  requireText(query, "query");
  const matchCount = normalizeMatchCount(options.matchCount);
  const candidateDepth = normalizeMatchCount(options.candidateDepth ?? 30);
  const keyTerms = normalizeKeyTerms(options.keyTerms);
  const sourceIds = normalizeSourceIds(options.sourceIds);
  if (sourceIds && sourceIds.length === 0) {
    return [];
  }

  const embed = options.embed ?? createEmbedding;
  const embedding = await embed(query.trim(), "RETRIEVAL_QUERY");
  if (!Array.isArray(embedding) || embedding.length !== 1536 || !embedding.every((value) => Number.isFinite(value))) {
    throw new Error("Query embedding must be a finite 1536-dimensional vector.");
  }

  const { data, error } = await options.workspace.client.rpc("match_approved_experience_chunks_hybrid", {
    p_workspace_id: options.workspace.workspaceId,
    query_embedding: JSON.stringify(embedding),
    key_terms: keyTerms,
    match_count: matchCount,
    source_ids: sourceIds,
    candidate_depth: candidateDepth,
  });
  if (error) {
    throw new Error(`Failed to search approved experience evidence: ${error.message ?? error.code ?? "unknown error"}`);
  }

  return ((Array.isArray(data) ? data : []) as Array<ApprovedExperienceSearchRow & Record<string, unknown>>).map((row) => ({
    ...mapApprovedSearchRow(row),
    vector_rank: nullableRank(row.vector_rank),
    keyword_rank: nullableRank(row.keyword_rank),
    fused_score: Number(row.fused_score),
  }));
}

/** One experience to expand: the revision it was retrieved from and its logical experience ID. */
export interface ApprovedExperienceRef {
  revision_id: string;
  logical_experience_id: string;
}

export interface ApprovedExperiencePassageReadOptions {
  workspace: WorkspaceScope<ApprovedExperienceSearchClient>;
}

const MAX_EXPERIENCES_PER_READ = 100;

/**
 * Reads every active passage of the given experiences in request order, then parent and chunk order, with the same
 * eligibility as approved search. An experience whose revision is no longer the active indexed revision of a
 * nondeleted source returns nothing, so callers can count it as stale.
 */
export async function readApprovedExperiencePassages(
  experiences: readonly ApprovedExperienceRef[],
  options: ApprovedExperiencePassageReadOptions,
): Promise<ApprovedExperienceSearchResult[]> {
  if (experiences.length === 0) return [];
  if (experiences.length > MAX_EXPERIENCES_PER_READ) {
    throw new Error(`At most ${MAX_EXPERIENCES_PER_READ} experiences can be read at once.`);
  }
  for (const experience of experiences) {
    requireText(experience.revision_id, "revision_id");
    requireText(experience.logical_experience_id, "logical_experience_id");
  }
  const { data, error } = await options.workspace.client.rpc("read_approved_experience_passages", {
    p_workspace_id: options.workspace.workspaceId,
    revision_ids: experiences.map((experience) => experience.revision_id),
    logical_experience_ids: experiences.map((experience) => experience.logical_experience_id),
  });
  if (error) {
    throw new Error(`Failed to read approved experience passages: ${error.message ?? error.code ?? "unknown error"}`);
  }
  return ((Array.isArray(data) ? data : []) as ApprovedExperienceSearchRow[]).map(mapApprovedSearchRow);
}

export interface ApprovedRevisionContentRow {
  id: string;
  source_id: string;
  approved_json: unknown;
}

type ApprovedRevisionContentResult = PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;

/** The read-only slice of a Supabase client the citation label lookup needs: `from().select().eq().in().in()`. */
export interface ApprovedRevisionContentClient {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        in(column: string, values: string[]): {
          in(column: string, values: string[]): ApprovedRevisionContentResult;
        };
      };
    };
  };
}

export interface ApprovedRevisionContentOptions {
  workspace: WorkspaceScope<ApprovedRevisionContentClient>;
}

/**
 * Reads the retained approved content of revisions that retrieval already returned, so callers can label citations.
 * One read-only query, scoped to both the revision IDs and their source IDs; it never widens what was retrieved.
 */
export async function readApprovedRevisionContent(
  revisionIds: string[],
  sourceIds: string[],
  options: ApprovedRevisionContentOptions,
): Promise<ApprovedRevisionContentRow[]> {
  const revisions = [...new Set(revisionIds.filter((id) => typeof id === "string" && id.trim()))];
  const sources = [...new Set(sourceIds.filter((id) => typeof id === "string" && id.trim()))];
  if (revisions.length === 0 || sources.length === 0) {
    return [];
  }

  const { data, error } = await options.workspace.client
    .from("experience_revisions")
    .select("id, source_id, approved_json")
    .eq("workspace_id", options.workspace.workspaceId)
    .in("id", revisions)
    .in("source_id", sources);
  if (error) {
    throw new Error(`Failed to read approved revision content: ${error.message ?? error.code ?? "unknown error"}`);
  }
  return (Array.isArray(data) ? data : []) as ApprovedRevisionContentRow[];
}

/** Approved content of one source's active indexed revision. */
export interface ActiveApprovedContentRow {
  source_id: string;
  revision_id: string;
  approved_content_hash: string;
  approved_json: unknown;
}

type ActiveApprovedContentResult = { data: unknown; error: { code?: string; message?: string } | null };

/** A Supabase filter chain: each filter returns the same chain, which resolves to rows. */
export interface ActiveApprovedContentQuery extends PromiseLike<ActiveApprovedContentResult> {
  is(column: string, value: null): ActiveApprovedContentQuery;
  in(column: string, values: string[]): ActiveApprovedContentQuery;
  eq(column: string, value: string): ActiveApprovedContentQuery;
}

/** The read-only slice of a Supabase client the active content read needs: `from().select()` and filters. */
export interface ActiveApprovedContentClient {
  from(table: string): { select(columns: string): ActiveApprovedContentQuery };
}

export interface ActiveApprovedContentOptions {
  /** Limits the read to these sources. The evaluation harness passes its seeded sources; JD-fit passes none. */
  sourceIds?: string[];
  workspace: WorkspaceScope<ActiveApprovedContentClient>;
}

/**
 * Reads the approved content of every active indexed revision of a nondeleted source, with the same eligibility as
 * approved search: the source's active revision, status indexed, approved content and hash present. Two selects, no
 * writes. Used for computed facts, which need whole records rather than retrieved passages.
 */
export async function readActiveApprovedContent(options: ActiveApprovedContentOptions): Promise<ActiveApprovedContentRow[]> {
  if (options.sourceIds && options.sourceIds.length === 0) return [];
  const { client, workspaceId } = options.workspace;
  let sourceQuery = client
    .from("experience_sources")
    .select("id, active_revision_id")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null);
  if (options.sourceIds) sourceQuery = sourceQuery.in("id", [...new Set(options.sourceIds)]);
  const sources = await sourceQuery;
  if (sources.error) {
    throw new Error(`Failed to read active experience sources: ${sources.error.message ?? sources.error.code ?? "unknown error"}`);
  }
  const activeBySource = new Map<string, string>();
  for (const row of (Array.isArray(sources.data) ? sources.data : []) as Array<{ id?: unknown; active_revision_id?: unknown }>) {
    if (typeof row.id === "string" && typeof row.active_revision_id === "string") activeBySource.set(row.id, row.active_revision_id);
  }
  if (activeBySource.size === 0) return [];

  const revisions = await client
    .from("experience_revisions")
    .select("id, source_id, approved_content_hash, approved_json")
    .eq("workspace_id", workspaceId)
    .in("id", [...new Set(activeBySource.values())])
    .eq("status", "indexed");
  if (revisions.error) {
    throw new Error(`Failed to read active approved content: ${revisions.error.message ?? revisions.error.code ?? "unknown error"}`);
  }
  const rows: ActiveApprovedContentRow[] = [];
  for (const row of (Array.isArray(revisions.data) ? revisions.data : []) as Array<Record<string, unknown>>) {
    const { id, source_id: sourceId, approved_content_hash: hash, approved_json: approved } = row;
    if (typeof id !== "string" || typeof sourceId !== "string" || activeBySource.get(sourceId) !== id) continue;
    if (typeof hash !== "string" || !hash || approved === null || approved === undefined) continue;
    rows.push({ source_id: sourceId, revision_id: id, approved_content_hash: hash, approved_json: approved });
  }
  return rows.sort((left, right) => left.source_id.localeCompare(right.source_id));
}
