import mammoth from "mammoth";
import { z } from "zod";
import { extractTextWithPdf2Json, extractTextWithPdftotext } from "../documentExtraction";
import type { SupabaseClient } from "@supabase/supabase-js";
import { scopeOf, type WorkspaceContext } from "../workspace";
import { ExperienceApiError } from "./apiRoutes";
import {
  buildCoverageReport,
  findBlockDispositionIssues,
  hashCanonicalRevisionContent,
  parseCanonicalExperienceRevision,
  resolveRevisionSourceReferences,
  StructuredExperienceExportSchema,
  upgradeCanonicalRevision,
  type CanonicalExperienceRevision,
  type ExtractionSnapshot,
} from "./contracts";
import {
  persistExperienceDraft,
  recordExperienceParseFailure,
  type ExperienceDraftPersistenceClient,
} from "./draftPersistence";
import {
  buildExperienceExtractionSnapshot,
  persistExperienceExtractionSnapshot,
  snapshotFromExperienceExtractionRow,
  type ExperienceExtractionSnapshotClient,
} from "./extractionSnapshot";
import {
  EXPERIENCE_EMBEDDING_PREPARATION_BATCH_SIZE,
  EXPERIENCE_EMBEDDING_PREPARATION_TIMEOUT_MS,
  prepareExperienceEmbeddingBatch,
  type ExperienceEmbeddingPreparationClient,
} from "./embeddingPreparation";
import {
  ExperienceValidationError,
  validateExperienceExtractedText,
  validateExperienceSourceFile,
  type ExperienceSourceFileDescriptor,
} from "./extractionValidation";
import {
  buildExperienceSourceStoragePath,
  hashExperienceSourceBytes,
  storeExperienceSourceFile,
  type ExperienceSourceStorageClient,
} from "./sourceStorage";
import { StructuredGenerationError, generateValidatedStructuredExperienceDraft } from "./structuredGeneration";
import { freezeApprovedExperienceIndexPlan } from "./parentPlanning";
import { numberApprovedVersions, versionNumberMap, type ApprovedRevisionRow } from "./versionNumbers";

export type ExperienceAction = "extract" | "parse" | "review" | "approve" | "index" | "retry";
export type ExperienceServiceClient = SupabaseClient;

interface SourceRow {
  id: string;
  original_byte_sha256: string;
  original_file_name: string;
  original_file_type: string;
  original_file_size: number;
  storage_bucket: string;
  storage_path: string;
  status: string;
  latest_extraction_id: string | null;
  latest_draft_revision_id: string | null;
  latest_approved_revision_id: string | null;
  active_revision_id: string | null;
  failure: unknown;
  cleanup_error: unknown;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  storage_uploaded_at?: string | null;
}

interface ExtractionRow {
  id: string;
  source_id: string;
  text_sha256: string;
  parser_version: string;
  normalization_version: string;
  blocks: unknown;
  warnings: unknown;
  created_at?: string;
}

interface RevisionRow {
  id: string;
  source_id: string;
  extraction_id: string;
  status: string;
  draft_json: unknown;
  draft_version: number;
  approved_json: unknown;
  approved_content_hash: string | null;
  model_version: string | null;
  prompt_version: string | null;
  parse_error: unknown;
  created_at?: string;
  updated_at?: string;
}

interface ExecutionLease {
  source_id: string;
  execution_token: string;
  execution_stage: string;
  execution_token_expires_at: string;
  status: string;
}

interface SupabaseErrorLike {
  code?: string;
  message?: string;
  name?: string;
}

interface DraftFieldError {
  path: string;
  code: string;
  message: string;
}

const SaveExperienceDraftRequestSchema = z.object({
  revision_id: z.string().min(1),
  expected_draft_version: z.number().int().positive(),
  draft: z.unknown(),
});

const ApproveExperienceRevisionRequestSchema = z.object({
  revision_id: z.string().min(1),
  expected_draft_version: z.number().int().positive(),
});

const CreateDraftFromApprovedRequestSchema = z.object({
  approved_revision_id: z.string().min(1).optional(),
});

const IndexExperienceRevisionRequestSchema = z.object({
  revision_id: z.string().min(1).optional(),
});

type ExecutionStage = "extracting" | "parsing" | "indexing";
type ExperienceEmbeddingFunction = NonNullable<Parameters<typeof prepareExperienceEmbeddingBatch>[0]["embed"]>;

export interface IndexExperienceRevisionOptions {
  batchSize?: number;
  maxDurationMs?: number;
  embed?: ExperienceEmbeddingFunction;
  /**
   * Runs once per revision, before its first embedding batch (no chunk prepared yet). The demo meters index runs here,
   * so a revision that needs several batches counts once.
   */
  beforeIndexRun?: () => Promise<void>;
}

/** Whether any chunk of the revision is already embedded, i.e. its index run has started. */
async function hasPreparedChunks(revisionId: string, workspace: WorkspaceContext) {
  const { data, error } = await workspace.client
    .from("experience_index_staging")
    .select("revision_id")
    .eq("workspace_id", workspace.workspaceId)
    .eq("revision_id", revisionId)
    .not("prepared_at", "is", null)
    .limit(1);
  if (error) throw new Error(`Failed to read indexing progress: ${errorMessage(error)}`);
  return (data ?? []).length > 0;
}

function errorMessage(error: SupabaseErrorLike) {
  return error.message || error.code || error.name || "Unknown Supabase error";
}

function safeCode(error: unknown) {
  if (error instanceof ExperienceApiError) {
    return error.code;
  }
  if (error instanceof ExperienceValidationError || error instanceof StructuredGenerationError) {
    return error.code;
  }
  return "experience-stage-failed";
}

function safeMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function normalizeRows<T>(data: unknown): T[] {
  return Array.isArray(data) ? (data as T[]) : [];
}

function firstRow<T>(data: unknown): T | null {
  return normalizeRows<T>(data)[0] ?? null;
}

function sourceSummary(row: SourceRow, versionNumbers: ReadonlyMap<string, number>) {
  const versionOf = (revisionId: string | null) => (revisionId ? versionNumbers.get(revisionId) ?? null : null);
  return {
    id: row.id,
    file_name: row.original_file_name,
    file_type: row.original_file_type,
    file_size: row.original_file_size,
    byte_sha256: row.original_byte_sha256,
    status: row.status,
    latest_extraction_id: row.latest_extraction_id,
    latest_draft_revision_id: row.latest_draft_revision_id,
    latest_approved_revision_id: row.latest_approved_revision_id,
    active_revision_id: row.active_revision_id,
    active_version_number: versionOf(row.active_revision_id),
    latest_approved_version_number: versionOf(row.latest_approved_revision_id),
    failure: row.failure,
    cleanup_error: row.cleanup_error,
    created_at: row.created_at,
    updated_at: row.updated_at,
    storage_uploaded_at: row.storage_uploaded_at ?? null,
    actions: availableExperienceActions(row.status),
  };
}

export function availableExperienceActions(status: string): ExperienceAction[] {
  switch (status) {
    case "uploaded":
      return ["extract"];
    case "extracted":
      return ["parse"];
    case "draft":
      return ["review", "parse"];
    case "approved":
      return ["index"];
    case "indexing":
      return ["index"];
    case "failed":
      return ["retry"];
    case "cleanup-pending":
      return ["retry"];
    case "indexed":
      return ["review", "parse"];
    default:
      return [];
  }
}

async function getSourceRow(sourceId: string, workspace: WorkspaceContext): Promise<SourceRow> {
  const { data, error } = await workspace.client
    .from("experience_sources")
    .select("*")
    .eq("workspace_id", workspace.workspaceId)
    .eq("id", sourceId)
    .is("deleted_at", null)
    .limit(1);
  if (error) {
    throw new ExperienceApiError("source-read-failed", errorMessage(error), 500);
  }
  const row = firstRow<SourceRow>(data);
  if (!row) {
    throw new ExperienceApiError("source-not-found", "Experience source was not found.", 404);
  }
  return row;
}

async function listExtractionRows(sourceId: string, workspace: WorkspaceContext, limit = 5): Promise<ExtractionRow[]> {
  const { data, error } = await workspace.client
    .from("experience_extractions")
    .select("*")
    .eq("workspace_id", workspace.workspaceId)
    .eq("source_id", sourceId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    throw new ExperienceApiError("extractions-read-failed", errorMessage(error), 500);
  }
  return normalizeRows<ExtractionRow>(data);
}

async function listRevisionRows(sourceId: string, workspace: WorkspaceContext, limit = 5): Promise<RevisionRow[]> {
  const { data, error } = await workspace.client
    .from("experience_revisions")
    .select("*")
    .eq("workspace_id", workspace.workspaceId)
    .eq("source_id", sourceId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    throw new ExperienceApiError("revisions-read-failed", errorMessage(error), 500);
  }
  return normalizeRows<RevisionRow>(data);
}

async function listApprovedRevisionRows(
  workspace: WorkspaceContext,
  sourceIds: readonly string[],
): Promise<Array<ApprovedRevisionRow & { source_id: string }>> {
  if (sourceIds.length === 0) {
    return [];
  }
  const { data, error } = await workspace.client
    .from("experience_revisions")
    .select("id, source_id, approved_at")
    .eq("workspace_id", workspace.workspaceId)
    .in("source_id", [...sourceIds])
    .not("approved_at", "is", null);
  if (error) {
    throw new ExperienceApiError("revisions-read-failed", errorMessage(error), 500);
  }
  return normalizeRows<ApprovedRevisionRow & { source_id: string }>(data);
}

function approvedVersionsBySource(rows: ReadonlyArray<ApprovedRevisionRow & { source_id: string }>) {
  const grouped = new Map<string, ApprovedRevisionRow[]>();
  for (const row of rows) {
    const list = grouped.get(row.source_id) ?? [];
    list.push(row);
    grouped.set(row.source_id, list);
  }
  const numbers = new Map<string, number>();
  for (const list of grouped.values()) {
    for (const [revisionId, versionNumber] of versionNumberMap(numberApprovedVersions(list))) {
      numbers.set(revisionId, versionNumber);
    }
  }
  return numbers;
}

async function getExtractionRow(extractionId: string, sourceId: string, workspace: WorkspaceContext): Promise<ExtractionRow> {
  const { data, error } = await workspace.client
    .from("experience_extractions")
    .select("*")
    .eq("workspace_id", workspace.workspaceId)
    .eq("id", extractionId)
    .eq("source_id", sourceId)
    .limit(1);
  if (error) {
    throw new ExperienceApiError("extraction-read-failed", errorMessage(error), 500);
  }
  const row = firstRow<ExtractionRow>(data);
  if (!row) {
    throw new ExperienceApiError("extraction-not-found", "Experience extraction snapshot was not found.", 404);
  }
  return row;
}

async function getRevisionRow(revisionId: string, sourceId: string, workspace: WorkspaceContext): Promise<RevisionRow> {
  const { data, error } = await workspace.client
    .from("experience_revisions")
    .select("*")
    .eq("workspace_id", workspace.workspaceId)
    .eq("id", revisionId)
    .eq("source_id", sourceId)
    .limit(1);
  if (error) {
    throw new ExperienceApiError("revision-read-failed", errorMessage(error), 500);
  }
  const row = firstRow<RevisionRow>(data);
  if (!row) {
    throw new ExperienceApiError("revision-not-found", "Experience draft revision was not found.", 404);
  }
  return row;
}

async function getSnapshotForRevisionRow(source: SourceRow, revision: RevisionRow, workspace: WorkspaceContext) {
  const extractionRow = await getExtractionRow(revision.extraction_id, source.id, workspace);
  return snapshotFromExperienceExtractionRow(
    {
      id: extractionRow.id,
      source_id: extractionRow.source_id,
      text_sha256: extractionRow.text_sha256,
      parser_version: extractionRow.parser_version,
      normalization_version: extractionRow.normalization_version,
      blocks: extractionRow.blocks as never,
      warnings: extractionRow.warnings as never,
    },
    {
      sourceId: source.id,
      originalFileName: source.original_file_name,
      originalFileType: source.original_file_type,
      byteSha256: source.original_byte_sha256,
    },
  );
}

function fieldError(path: string, code: string, message: string): DraftFieldError {
  return { path, code, message };
}

function throwDraftValidation(errors: DraftFieldError[]): never {
  throw new ExperienceApiError("draft-validation-failed", "Experience draft could not be saved.", 422, {
    field_errors: errors,
  });
}

function isAcceptedRevisionStatus(status: string): boolean {
  return status === "approved" || status === "indexing" || status === "indexed";
}

function zodFieldErrors(error: z.ZodError): DraftFieldError[] {
  return error.issues.map((issue) =>
    fieldError(issue.path.join(".") || "draft", "invalid-draft-field", issue.message),
  );
}

async function acquireExecution(sourceId: string, stage: ExecutionStage, workspace: WorkspaceContext) {
  const { data, error } = await workspace.client.rpc("acquire_experience_source_execution", {
    p_workspace_id: workspace.workspaceId,
    p_source_id: sourceId,
    p_stage: stage,
    p_lease_seconds: stage === "extracting" ? 90 : 180,
  });
  if (error) {
    throw new ExperienceApiError("execution-conflict", errorMessage(error), 409);
  }
  const lease = firstRow<ExecutionLease>(data) ?? (data as ExecutionLease | null);
  if (!lease?.execution_token) {
    throw new ExperienceApiError("execution-not-acquired", "Experience execution lease was not acquired.", 409);
  }
  return lease;
}

async function completeFailedExecution(
  sourceId: string,
  token: string,
  stage: ExecutionStage,
  error: unknown,
  workspace: WorkspaceContext,
) {
  await workspace.client.rpc("complete_experience_source_execution", {
    p_workspace_id: workspace.workspaceId,
    p_source_id: sourceId,
    p_execution_token: token,
    p_stage: stage,
    p_next_status: "failed",
    p_latest_extraction_id: null,
    p_latest_draft_revision_id: null,
    p_failure: {
      stage: stage === "extracting" ? "extraction" : stage,
      code: safeCode(error),
      message: safeMessage(error, `${stage} failed.`),
      recoverable_action: stage === "extracting" ? "retry-extract" : stage === "parsing" ? "retry-parse" : "retry-index",
    },
  });
}

async function completeIndexingExecution(
  source: SourceRow,
  lease: ExecutionLease,
  nextStatus: "indexing" | "indexed" | "approved" | "failed",
  workspace: WorkspaceContext,
  failure: Record<string, unknown> | null = null,
) {
  // Approval can change lifecycle state without replacing an indexing token.
  // Compare those pointers atomically, not in a read followed by completion.
  let query = workspace.client.from("experience_sources").update({
    status: nextStatus,
    failure,
    execution_token: null,
    execution_stage: null,
    execution_token_expires_at: null,
    execution_started_at: null,
  })
    .eq("workspace_id", workspace.workspaceId)
    .eq("id", source.id)
    .eq("execution_token", lease.execution_token)
    .eq("execution_stage", "indexing")
    .eq("status", "indexing")
    .eq("execution_token_expires_at", lease.execution_token_expires_at)
    // Postgres resolves this timestamp input using database transaction time.
    .gt("execution_token_expires_at", "now")
    .is("deleted_at", null);
  for (const key of ["latest_approved_revision_id", "active_revision_id", "latest_draft_revision_id"] as const) {
    query = source[key] === null ? query.is(key, null) : query.eq(key, source[key]);
  }
  const { data, error } = await query.select("id");
  if (error || !data?.length) {
    throw new ExperienceApiError(
      "index-completion-failed",
      "Indexing state changed or its lease expired. Refresh the source before continuing.",
      409,
    );
  }
}

async function downloadPrivateSource(row: SourceRow, workspace: WorkspaceContext): Promise<Buffer> {
  const { data, error } = await workspace.client.storage.from(row.storage_bucket).download(row.storage_path);
  if (error || !data) {
    throw new ExperienceApiError("source-file-unavailable", error ? errorMessage(error) : "Private source file is unavailable.", 404);
  }
  return Buffer.from(await data.arrayBuffer());
}

async function updateSourceCleanupStatus(
  sourceId: string,
  status: "deleted" | "cleanup-pending",
  cleanupError: Record<string, unknown> | null,
  workspace: WorkspaceContext,
) {
  const { error } = await workspace.client
    .from("experience_sources")
    .update({
      status,
      cleanup_error: cleanupError,
    })
    .eq("workspace_id", workspace.workspaceId)
    .eq("id", sourceId);
  if (error) {
    throw new ExperienceApiError("source-cleanup-status-failed", errorMessage(error), 500);
  }
}

/** Turns an uploaded file into text segments and warnings. Exported for the parse-coverage evaluation. */
export async function extractTextForExperienceSource(buffer: Buffer, descriptor: ExperienceSourceFileDescriptor) {
  if (descriptor.kind === "pdf") {
    const text = (await extractTextWithPdftotext(buffer)) || (await extractTextWithPdf2Json(buffer));
    return {
      segments: [{ text, locator: { kind: "unknown" as const } }],
      warnings: [],
    };
  }

  const result = await mammoth.extractRawText({ buffer });
  return {
    segments: [{ text: result.value, locator: { kind: "unknown" as const } }],
    warnings: result.messages.map((message) => message.message).filter(Boolean),
  };
}

export async function uploadExperienceSourceFromFile(file: File, workspace: WorkspaceContext) {
  if (!file) {
    throw new ExperienceApiError("file-required", "Experience source file is required.", 400);
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  validateExperienceSourceFile({
    bytes,
    fileName: file.name,
    fileType: file.type,
  });
  const stored = await storeExperienceSourceFile(
    {
      bytes,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
    },
    scopeOf<ExperienceSourceStorageClient>(workspace),
  );

  return {
    source: {
      id: stored.id,
      file_name: stored.originalFileName,
      file_type: stored.originalFileType,
      file_size: stored.originalFileSize,
      byte_sha256: stored.originalByteSha256,
      status: stored.status,
      storage_uploaded_at: stored.storage.uploadedAt,
      actions: availableExperienceActions(stored.status),
    },
    upload_state: stored.uploadState,
    next_action: stored.status === "uploaded" ? "extract" : availableExperienceActions(stored.status)[0] ?? null,
  };
}

/** Statuses in which a source's file must not be swapped: work is running or the source is going away. */
const VERSION_BUSY_STATUSES = new Set(["extracting", "parsing", "indexing", "deleted", "cleanup-pending"]);

/**
 * "Upload new version" (design D2): give an existing source a new file without creating a second source. The source
 * keeps its ID and its latest approved and active revisions, so its indexed version stays searchable until a revision
 * parsed from the new file is published; it returns to `uploaded` with no latest extraction or draft. The swap is one
 * guarded row update (the same pattern as indexing completion), so a concurrent lease or change makes it miss.
 */
export async function uploadExperienceSourceVersion(sourceId: string, file: File, workspace: WorkspaceContext) {
  if (!file) {
    throw new ExperienceApiError("file-required", "Experience source file is required.", 400);
  }
  const supabase = workspace.client;
  const bytes = Buffer.from(await file.arrayBuffer());
  validateExperienceSourceFile({ bytes, fileName: file.name, fileType: file.type });
  const source = (await getSourceRow(sourceId, workspace)) as SourceRow & {
    execution_token?: string | null;
    execution_token_expires_at?: string | null;
  };
  const leaseLive =
    Boolean(source.execution_token) &&
    (!source.execution_token_expires_at || Date.parse(source.execution_token_expires_at) > Date.now());
  if (VERSION_BUSY_STATUSES.has(source.status) || leaseLive) {
    throw new ExperienceApiError("source-busy", "This file is being processed. Try again when the current step finishes.", 409);
  }

  const previous = { hash: source.original_byte_sha256, path: source.storage_path, status: source.status, token: source.execution_token ?? null };
  const byteSha256 = hashExperienceSourceBytes(bytes);
  if (byteSha256 === previous.hash) {
    throw new ExperienceApiError("same-file", "This is already the current file.", 409);
  }
  const { data: duplicates, error: duplicateError } = await supabase
    .from("experience_sources")
    .select("id, original_file_name")
    .eq("workspace_id", workspace.workspaceId)
    .eq("original_byte_sha256", byteSha256)
    .is("deleted_at", null)
    .limit(1);
  if (duplicateError) {
    throw new ExperienceApiError("source-read-failed", errorMessage(duplicateError), 500);
  }
  const duplicate = firstRow<{ id: string; original_file_name: string }>(duplicates);
  if (duplicate) {
    throw new ExperienceApiError("duplicate-source", `This file is already uploaded as ${duplicate.original_file_name}.`, 409, {
      source_id: duplicate.id,
      file_name: duplicate.original_file_name,
    });
  }

  const fileName = file.name.trim();
  const fileType = file.type || "application/octet-stream";
  const storagePath = buildExperienceSourceStoragePath(workspace.workspaceId, byteSha256, fileName);
  const { error: uploadError } = await supabase.storage.from(source.storage_bucket).upload(storagePath, bytes, {
    contentType: fileType,
    upsert: false,
  });
  const alreadyStored = Boolean(uploadError) && /already exists|duplicate|409/i.test(`${uploadError?.message ?? ""} ${(uploadError as { statusCode?: string } | null)?.statusCode ?? ""}`);
  if (uploadError && !alreadyStored) {
    throw new ExperienceApiError("source-upload-failed", errorMessage(uploadError), 500);
  }
  const discardUpload = async () => {
    if (!alreadyStored) await supabase.storage.from(source.storage_bucket).remove([storagePath]);
  };

  const uploadedAt = new Date().toISOString();
  let swap = supabase
    .from("experience_sources")
    .update({
      original_byte_sha256: byteSha256,
      original_file_name: fileName,
      original_file_type: fileType,
      original_file_size: bytes.byteLength,
      storage_path: storagePath,
      storage_uploaded_at: uploadedAt,
      status: "uploaded",
      failure: null,
      latest_extraction_id: null,
      latest_draft_revision_id: null,
    })
    .eq("workspace_id", workspace.workspaceId)
    .eq("id", source.id)
    .eq("original_byte_sha256", previous.hash)
    .eq("status", previous.status)
    .is("deleted_at", null);
  swap = previous.token ? swap.eq("execution_token", previous.token) : swap.is("execution_token", null);
  const { data: swapped, error: swapError } = await swap.select("id");
  if (swapError) {
    await discardUpload();
    if (swapError.code === "23505") {
      throw new ExperienceApiError("duplicate-source", "This file is already uploaded as another experience file.", 409);
    }
    throw new ExperienceApiError("source-version-failed", errorMessage(swapError), 500);
  }
  if (!Array.isArray(swapped) || swapped.length === 0) {
    await discardUpload();
    throw new ExperienceApiError("source-changed", "This file changed while uploading. Refresh and try again.", 409);
  }

  if (previous.path !== storagePath) {
    // The replaced file is no longer referenced: extractions keep their own text. Failing to remove it is not fatal.
    const { error: removeError } = await supabase.storage.from(source.storage_bucket).remove([previous.path]);
    if (removeError) console.warn(`Could not remove the previous file of source ${source.id}: ${errorMessage(removeError)}`);
  }

  return {
    source: {
      id: source.id,
      file_name: fileName,
      file_type: fileType,
      file_size: bytes.byteLength,
      byte_sha256: byteSha256,
      status: "uploaded",
      storage_uploaded_at: uploadedAt,
      active_revision_id: source.active_revision_id,
      latest_approved_revision_id: source.latest_approved_revision_id,
      actions: availableExperienceActions("uploaded"),
    },
    next_action: "extract",
  };
}

export async function listExperienceSources(workspace: WorkspaceContext) {
  const supabase = workspace.client;
  const { data, error } = await supabase
    .from("experience_sources")
    .select("*")
    .eq("workspace_id", workspace.workspaceId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    throw new ExperienceApiError("sources-read-failed", errorMessage(error), 500);
  }
  const rows = normalizeRows<SourceRow>(data);
  const versionNumbers = approvedVersionsBySource(await listApprovedRevisionRows(workspace, rows.map((row) => row.id)));
  const counts = await activeRevisionCounts(workspace, rows);
  return {
    sources: rows.map((row) => ({
      ...sourceSummary(row, versionNumbers),
      ...(row.active_revision_id && counts.get(row.active_revision_id)),
    })),
  };
}

/**
 * Experience and evidence counts of each indexed file's active revision, for the list's meta line (F18). Best effort:
 * a failed read leaves the counts out instead of failing the list.
 */
async function activeRevisionCounts(
  workspace: WorkspaceContext,
  rows: ReadonlyArray<Pick<SourceRow, "active_revision_id">>,
): Promise<Map<string, { experience_count: number; evidence_count: number }>> {
  const ids = rows.map((row) => row.active_revision_id).filter((id): id is string => Boolean(id));
  const counts = new Map<string, { experience_count: number; evidence_count: number }>();
  if (ids.length === 0) return counts;
  try {
    const { data, error } = await workspace.client.from("experience_revisions").select("id, approved_json").eq("workspace_id", workspace.workspaceId).in("id", ids);
    if (error) return counts;
    for (const row of normalizeRows<{ id: string; approved_json: unknown }>(data)) {
      const experiences = (row.approved_json as { experiences?: Array<{ evidence_items?: unknown[] }> } | null)?.experiences;
      if (!Array.isArray(experiences)) continue;
      counts.set(row.id, {
        experience_count: experiences.length,
        evidence_count: experiences.reduce((sum, experience) => sum + (Array.isArray(experience?.evidence_items) ? experience.evidence_items.length : 0), 0),
      });
    }
  } catch {
    // Counts are optional.
  }
  return counts;
}

export async function getExperienceSourceDetail(sourceId: string, workspace: WorkspaceContext) {
  const source = await getSourceRow(sourceId, workspace);
  const [extractions, revisions, approvedRows] = await Promise.all([
    listExtractionRows(sourceId, workspace),
    listRevisionRows(sourceId, workspace),
    listApprovedRevisionRows(workspace, [sourceId]),
  ]);
  const approvedVersions = numberApprovedVersions(approvedRows);

  return {
    source: sourceSummary(source, versionNumberMap(approvedVersions)),
    latest_extraction: extractions[0] ?? null,
    latest_revision: revisions[0] ?? null,
    revisions,
    approved_versions: approvedVersions,
  };
}

export async function extractExperienceSource(sourceId: string, workspace: WorkspaceContext) {
  const supabase = workspace.client;
  const lease = await acquireExecution(sourceId, "extracting", workspace);
  try {
    const source = await getSourceRow(sourceId, workspace);
    const buffer = await downloadPrivateSource(source, workspace);
    const descriptor = validateExperienceSourceFile({
      bytes: buffer,
      fileName: source.original_file_name,
      fileType: source.original_file_type,
    });
    const extracted = await extractTextForExperienceSource(buffer, descriptor);
    const text = extracted.segments.map((segment) => segment.text).join("\n\n");
    validateExperienceExtractedText({ text, sourceKind: descriptor.kind });
    const snapshot = buildExperienceExtractionSnapshot({
      sourceId: source.id,
      originalFileName: source.original_file_name,
      originalFileType: source.original_file_type,
      byteSha256: source.original_byte_sha256,
      segments: extracted.segments,
      warnings: extracted.warnings,
    });
    await persistExperienceExtractionSnapshot(snapshot, scopeOf<ExperienceExtractionSnapshotClient>(workspace));
    const { error } = await supabase.rpc("complete_experience_source_execution", {
      p_workspace_id: workspace.workspaceId,
      p_source_id: sourceId,
      p_execution_token: lease.execution_token,
      p_stage: "extracting",
      p_next_status: "extracted",
      p_latest_extraction_id: snapshot.extraction_snapshot_id,
      p_latest_draft_revision_id: null,
      p_failure: null,
    });
    if (error) {
      throw new ExperienceApiError("extract-completion-failed", errorMessage(error), 409);
    }
    return {
      source_id: sourceId,
      status: "extracted",
      extraction: {
        extraction_snapshot_id: snapshot.extraction_snapshot_id,
        text_sha256: snapshot.text_sha256,
        blocks: snapshot.blocks.length,
        warnings: snapshot.warnings,
      },
      next_action: "parse",
    };
  } catch (error) {
    await completeFailedExecution(sourceId, lease.execution_token, "extracting", error, workspace);
    throw error;
  }
}

export interface ParseExperienceSourceOptions {
  /** Stands in for the model call. Demo seeding passes the template's approved content so seeding costs no model call. */
  generate?: typeof generateValidatedStructuredExperienceDraft;
  /** Runs before the parse starts (and so before its model call); the demo meters parse runs here. */
  beforeModelCall?: () => Promise<void>;
}

export async function parseExperienceSource(sourceId: string, workspace: WorkspaceContext, options: ParseExperienceSourceOptions = {}) {
  // Metered before the lease, so a refusal leaves the source as it was instead of recording a parse failure.
  if (!options.generate) await options.beforeModelCall?.();
  const lease = await acquireExecution(sourceId, "parsing", workspace);
  try {
    const source = await getSourceRow(sourceId, workspace);
    const extractions = await listExtractionRows(sourceId, workspace, 1);
    const latestExtraction = extractions[0];
    if (!latestExtraction) {
      throw new ExperienceApiError("extraction-required", "Experience source must be extracted before parsing.", 409);
    }
    const snapshot = snapshotFromExperienceExtractionRow(
      {
        id: latestExtraction.id,
        source_id: latestExtraction.source_id,
        text_sha256: latestExtraction.text_sha256,
        parser_version: latestExtraction.parser_version,
        normalization_version: latestExtraction.normalization_version,
        blocks: latestExtraction.blocks as never,
        warnings: latestExtraction.warnings as never,
      },
      {
        sourceId: source.id,
        originalFileName: source.original_file_name,
        originalFileType: source.original_file_type,
        byteSha256: source.original_byte_sha256,
      },
    );
    const generated = await (options.generate ?? generateValidatedStructuredExperienceDraft)({
      snapshot,
      revisionId: crypto.randomUUID(),
    });
    const draftJson = await persistExperienceDraft(
      {
        sourceId,
        executionToken: lease.execution_token,
        snapshot,
        draft: generated.draft,
        generation: generated.generation,
        repairAttempted: generated.repairAttempted,
        gapCheck: generated.gapCheck,
        parseWarnings: generated.warnings,
      },
      scopeOf<ExperienceDraftPersistenceClient>(workspace),
    );
    return {
      source_id: sourceId,
      status: "draft",
      revision_id: generated.draft.revision.revision_id,
      draft_version: generated.draft.revision.draft_version,
      repair_attempted: generated.repairAttempted,
      omitted_block_coverage: draftJson.omitted_block_coverage,
      next_action: "review",
    };
  } catch (error) {
    await recordExperienceParseFailure(
      {
        sourceId,
        executionToken: lease.execution_token,
        code: safeCode(error),
        message: safeMessage(error, "Experience parsing failed."),
      },
      scopeOf<ExperienceDraftPersistenceClient>(workspace),
    );
    throw error;
  }
}

/** A disposition must name a retained block that nothing cites. */
function blockDispositionFieldErrors(snapshot: ExtractionSnapshot, draft: CanonicalExperienceRevision): DraftFieldError[] {
  return findBlockDispositionIssues(snapshot, draft).map((issue) => fieldError(`blocks.${issue.block_id}`, issue.code, issue.message));
}

export async function saveExperienceDraft(sourceId: string, body: unknown, workspace: WorkspaceContext) {
  const supabase = workspace.client;
  let request: z.infer<typeof SaveExperienceDraftRequestSchema>;
  try {
    request = SaveExperienceDraftRequestSchema.parse(body);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throwDraftValidation(zodFieldErrors(error));
    }
    throw error;
  }

  const source = await getSourceRow(sourceId, workspace);
  const existingRevision = await getRevisionRow(request.revision_id, sourceId, workspace);
  const extractionRow = await getExtractionRow(existingRevision.extraction_id, sourceId, workspace);
  const snapshot = snapshotFromExperienceExtractionRow(
    {
      id: extractionRow.id,
      source_id: extractionRow.source_id,
      text_sha256: extractionRow.text_sha256,
      parser_version: extractionRow.parser_version,
      normalization_version: extractionRow.normalization_version,
      blocks: extractionRow.blocks as never,
      warnings: extractionRow.warnings as never,
    },
    {
      sourceId: source.id,
      originalFileName: source.original_file_name,
      originalFileType: source.original_file_type,
      byteSha256: source.original_byte_sha256,
    },
  );

  const fieldErrors: DraftFieldError[] = [];
  let draft: ReturnType<typeof parseCanonicalExperienceRevision> | null = null;
  try {
    draft = parseCanonicalExperienceRevision(request.draft);
  } catch (error) {
    if (error instanceof z.ZodError) {
      fieldErrors.push(...zodFieldErrors(error));
    } else {
      fieldErrors.push(fieldError("draft", "invalid-draft", safeMessage(error, "Draft is invalid.")));
    }
  }

  if (draft) {
    if (draft.source.source_id !== sourceId) {
      fieldErrors.push(fieldError("source.source_id", "source-mismatch", "Draft source does not match the route source."));
    }
    if (draft.extraction.extraction_snapshot_id !== snapshot.extraction_snapshot_id) {
      fieldErrors.push(
        fieldError("extraction.extraction_snapshot_id", "extraction-mismatch", "Draft extraction snapshot does not match the revision."),
      );
    }
    if (draft.extraction.text_sha256 !== snapshot.text_sha256) {
      fieldErrors.push(fieldError("extraction.text_sha256", "text-hash-mismatch", "Draft text hash does not match the retained extraction."));
    }
    if (draft.revision.revision_id !== request.revision_id) {
      fieldErrors.push(fieldError("revision.revision_id", "revision-mismatch", "Draft revision ID does not match the requested revision."));
    }
    if (draft.revision.status !== "draft") {
      fieldErrors.push(fieldError("revision.status", "draft-status-required", "Only draft revisions can be saved."));
    }
    if (draft.revision.draft_version !== request.expected_draft_version) {
      fieldErrors.push(fieldError("revision.draft_version", "draft-version-mismatch", "Draft version does not match the expected save version."));
    }
    const evidenceCount = draft.experiences.reduce((count, experience) => count + experience.evidence_items.length, 0);
    if (evidenceCount === 0) {
      fieldErrors.push(fieldError("experiences", "no-usable-evidence", "Draft must contain at least one source-grounded evidence item."));
    }

    try {
      // Validates every span against the retained snapshot. Unassigned blocks may be saved while review is in
      // progress; approval requires each one to be resolved.
      buildCoverageReport(snapshot, draft);
      if (snapshot.warnings.length > 0 && !draft.review_acknowledgements.warnings) {
        fieldErrors.push(fieldError("review_acknowledgements.warnings", "warnings-unacknowledged", "Extraction warnings must be acknowledged before saving."));
      }
      fieldErrors.push(...blockDispositionFieldErrors(snapshot, draft));
    } catch (error) {
      fieldErrors.push(fieldError("experiences", "invalid-source-selection", safeMessage(error, "Draft source references are invalid.")));
    }
  }

  if (fieldErrors.length > 0 || !draft) {
    throwDraftValidation(fieldErrors);
  }

  // Saving writes the current schema version; a version 1 draft is upgraded here, never an approved revision.
  const persistedDraft = upgradeCanonicalRevision({
    ...draft,
    revision: {
      ...draft.revision,
      draft_version: request.expected_draft_version + 1,
    },
  });
  const omittedBlockCoverage = buildCoverageReport(snapshot, persistedDraft);
  const draftJson = {
    canonical_revision: persistedDraft,
    parsing_checkpoints: [
      {
        stage: "canonical-validation",
        status: "completed",
        detail: {
          source_refs_resolved: true,
          saved_from_review: true,
        },
      },
    ],
    source_warnings: snapshot.warnings,
    omitted_block_coverage: omittedBlockCoverage,
  };

  const { data, error } = await supabase.rpc("update_experience_revision_draft", {
    p_workspace_id: workspace.workspaceId,
    p_revision_id: request.revision_id,
    p_expected_draft_version: request.expected_draft_version,
    p_draft_json: draftJson,
  });
  if (error) {
    const message = errorMessage(error);
    if (error.code === "40001" || message.toLowerCase().includes("conflict")) {
      throw new ExperienceApiError("draft-version-conflict", message, 409);
    }
    throw new ExperienceApiError("draft-save-failed", message, 500);
  }

  const updatedRevision = (firstRow<RevisionRow>(data) ?? (data as RevisionRow | null)) || {
    id: request.revision_id,
    draft_version: request.expected_draft_version + 1,
  };
  return {
    source_id: sourceId,
    revision_id: request.revision_id,
    draft_version: updatedRevision.draft_version,
    omitted_block_coverage: omittedBlockCoverage,
    next_action: "review",
  };
}

export async function approveExperienceRevision(sourceId: string, body: unknown, workspace: WorkspaceContext) {
  const supabase = workspace.client;
  let request: z.infer<typeof ApproveExperienceRevisionRequestSchema>;
  try {
    request = ApproveExperienceRevisionRequestSchema.parse(body);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throwDraftValidation(zodFieldErrors(error));
    }
    throw error;
  }

  const source = await getSourceRow(sourceId, workspace);
  if (source.latest_draft_revision_id !== request.revision_id) {
    throw new ExperienceApiError(
      "approval-candidate-stale",
      "Approval must target the latest saved draft revision for this source.",
      409,
    );
  }

  const existingRevision = await getRevisionRow(request.revision_id, sourceId, workspace);
  if (existingRevision.status !== "draft" || existingRevision.approved_content_hash) {
    throw new ExperienceApiError("revision-approval-conflict", "Only an unapproved draft revision can be approved.", 409);
  }
  if (existingRevision.draft_version !== request.expected_draft_version) {
    throw new ExperienceApiError("approval-version-conflict", "Draft version changed after review.", 409);
  }

  const extractionRow = await getExtractionRow(existingRevision.extraction_id, sourceId, workspace);
  const snapshot = snapshotFromExperienceExtractionRow(
    {
      id: extractionRow.id,
      source_id: extractionRow.source_id,
      text_sha256: extractionRow.text_sha256,
      parser_version: extractionRow.parser_version,
      normalization_version: extractionRow.normalization_version,
      blocks: extractionRow.blocks as never,
      warnings: extractionRow.warnings as never,
    },
    {
      sourceId: source.id,
      originalFileName: source.original_file_name,
      originalFileType: source.original_file_type,
      byteSha256: source.original_byte_sha256,
    },
  );

  const fieldErrors: DraftFieldError[] = [];
  const draftJson = existingRevision.draft_json as { canonical_revision?: unknown } | null;
  let draft: ReturnType<typeof parseCanonicalExperienceRevision> | null = null;
  try {
    draft = parseCanonicalExperienceRevision(draftJson?.canonical_revision);
  } catch (error) {
    if (error instanceof z.ZodError) {
      fieldErrors.push(...zodFieldErrors(error));
    } else {
      fieldErrors.push(fieldError("draft", "invalid-draft", safeMessage(error, "Draft is invalid.")));
    }
  }

  if (draft) {
    if (draft.source.source_id !== sourceId) {
      fieldErrors.push(fieldError("source.source_id", "source-mismatch", "Draft source does not match the route source."));
    }
    if (draft.extraction.extraction_snapshot_id !== snapshot.extraction_snapshot_id) {
      fieldErrors.push(
        fieldError("extraction.extraction_snapshot_id", "extraction-mismatch", "Draft extraction snapshot does not match the revision."),
      );
    }
    if (draft.extraction.text_sha256 !== snapshot.text_sha256) {
      fieldErrors.push(fieldError("extraction.text_sha256", "text-hash-mismatch", "Draft text hash does not match the retained extraction."));
    }
    if (draft.revision.revision_id !== request.revision_id) {
      fieldErrors.push(fieldError("revision.revision_id", "revision-mismatch", "Draft revision ID does not match the requested revision."));
    }
    if (draft.revision.status !== "draft") {
      fieldErrors.push(fieldError("revision.status", "draft-status-required", "Only draft revisions can be approved."));
    }
    if (draft.revision.draft_version !== request.expected_draft_version) {
      fieldErrors.push(fieldError("revision.draft_version", "draft-version-mismatch", "Draft version does not match the expected approval version."));
    }
    const evidenceCount = draft.experiences.reduce((count, experience) => count + experience.evidence_items.length, 0);
    if (evidenceCount === 0) {
      fieldErrors.push(fieldError("experiences", "no-usable-evidence", "Draft must contain at least one source-grounded evidence item."));
    }

    try {
      const coverage = buildCoverageReport(snapshot, draft);
      if (snapshot.warnings.length > 0 && !draft.review_acknowledgements.warnings) {
        fieldErrors.push(fieldError("review_acknowledgements.warnings", "warnings-unacknowledged", "Extraction warnings must be acknowledged before approval."));
      }
      // Every block must be cited or carry a disposition. The version 1 acknowledgement no longer dismisses them.
      for (const blockId of coverage.unreferencedBlocks) {
        fieldErrors.push(
          fieldError(`blocks.${blockId}`, "unassigned-block", `Block ${blockId} is unassigned. Add it to an experience or exclude it before approval.`),
        );
      }
      fieldErrors.push(...blockDispositionFieldErrors(snapshot, draft));
    } catch (error) {
      fieldErrors.push(fieldError("experiences", "invalid-source-selection", safeMessage(error, "Draft source references are invalid.")));
    }
  }

  if (fieldErrors.length > 0 || !draft) {
    throwDraftValidation(fieldErrors);
  }

  // Approval writes the current schema version too, so a version 1 draft is approved as version 2.
  const current = upgradeCanonicalRevision(draft);
  const approvedContentHash = hashCanonicalRevisionContent(current);
  const approvedRevision = parseCanonicalExperienceRevision({
    ...current,
    revision: {
      ...draft.revision,
      status: "approved",
      draft_version: request.expected_draft_version,
      approved_content_hash: approvedContentHash,
    },
  });

  const { data, error } = await supabase.rpc("approve_experience_revision", {
    p_workspace_id: workspace.workspaceId,
    p_source_id: sourceId,
    p_revision_id: request.revision_id,
    p_expected_draft_version: request.expected_draft_version,
    p_approved_json: approvedRevision,
    p_approved_content_hash: approvedContentHash,
  });
  if (error) {
    const message = errorMessage(error);
    if (error.code === "40001" || message.toLowerCase().includes("stale") || message.toLowerCase().includes("conflict")) {
      throw new ExperienceApiError("approval-version-conflict", message, 409);
    }
    throw new ExperienceApiError("approval-failed", message, 500);
  }

  const approvedRow = (firstRow<RevisionRow>(data) ?? (data as RevisionRow | null)) || {
    id: request.revision_id,
    draft_version: request.expected_draft_version,
    approved_content_hash: approvedContentHash,
  };
  return {
    source_id: sourceId,
    revision_id: request.revision_id,
    status: "approved",
    draft_version: approvedRow.draft_version,
    approved_content_hash: approvedRow.approved_content_hash ?? approvedContentHash,
    next_action: "index",
  };
}

function isConflictLike(error: SupabaseErrorLike) {
  const message = errorMessage(error).toLowerCase();
  return (
    error.code === "40001" ||
    message.includes("stale") ||
    message.includes("conflict") ||
    message.includes("deleted") ||
    message.includes("unavailable") ||
    message.includes("mismatch")
  );
}

export async function indexExperienceRevision(
  sourceId: string,
  body: unknown = {},
  workspace: WorkspaceContext,
  options: IndexExperienceRevisionOptions = {},
) {
  const supabase = workspace.client;
  let request: z.infer<typeof IndexExperienceRevisionRequestSchema>;
  try {
    request = IndexExperienceRevisionRequestSchema.parse(body ?? {});
  } catch (error) {
    if (error instanceof z.ZodError) {
      throwDraftValidation(zodFieldErrors(error));
    }
    throw error;
  }

  const source = await getSourceRow(sourceId, workspace);
  const revisionId = request.revision_id ?? source.latest_approved_revision_id ?? source.active_revision_id;
  if (!revisionId) {
    throw new ExperienceApiError("approved-revision-required", "An approved experience revision is required before indexing.", 409);
  }
  const staleCandidate = () => new ExperienceApiError(
    "index-candidate-stale",
    "This indexing request is outdated. Refresh and review the latest approved revision before indexing again.",
    409,
    { recoverable_action: "refresh-source" },
  );
  if (source.latest_approved_revision_id !== revisionId) {
    throw staleCandidate();
  }

  const revisionRow = await getRevisionRow(revisionId, sourceId, workspace);
  if (!isAcceptedRevisionStatus(revisionRow.status) || !revisionRow.approved_json || !revisionRow.approved_content_hash) {
    throw new ExperienceApiError("revision-not-approved", "Only approved experience revisions can be indexed.", 409);
  }

  const snapshot = await getSnapshotForRevisionRow(source, revisionRow, workspace);
  const approvedRevision = parseCanonicalExperienceRevision(revisionRow.approved_json);
  const approvedHash = hashCanonicalRevisionContent(approvedRevision);
  if (approvedHash !== revisionRow.approved_content_hash || approvedRevision.revision.approved_content_hash !== approvedHash) {
    throw new ExperienceApiError("approved-hash-mismatch", "Retained approved revision hash does not match its content.", 409);
  }

  const frozenPlan = freezeApprovedExperienceIndexPlan({ snapshot, revision: approvedRevision });
  const progressBase = {
    revision_id: revisionId,
    plan_hash: frozenPlan.plan_hash,
    approved_content_hash: frozenPlan.approved_content_hash,
    total_chunks: frozenPlan.expected_child_count,
    expected_parent_count: frozenPlan.expected_parent_count,
    expected_child_count: frozenPlan.expected_child_count,
    preparation_config: frozenPlan.preparation_config,
  };

  const alreadyIndexed = source.active_revision_id === revisionId && revisionRow.status === "indexed";
  // Metered before the lease, so a refusal leaves the source as it was.
  if (!alreadyIndexed && options.beforeIndexRun && !(await hasPreparedChunks(revisionId, workspace))) {
    await options.beforeIndexRun();
  }
  const lease = await acquireExecution(sourceId, "indexing", workspace);
  let publicationAttempted = false;
  let publicationAcknowledged = false;
  try {
    let progress = {
      ...progressBase,
      prepared_chunks: frozenPlan.expected_child_count,
      remaining_chunks: 0,
      newly_prepared_chunks: 0,
      previously_prepared_chunks: frozenPlan.expected_child_count,
      prepared_chunk_keys: [] as string[],
      next_chunk_keys: [] as string[],
    };
    if (!alreadyIndexed) {
      const preparation = await prepareExperienceEmbeddingBatch({
        snapshot,
        revision: approvedRevision,
        client: supabase as unknown as ExperienceEmbeddingPreparationClient,
        workspaceId: workspace.workspaceId,
        executionToken: lease.execution_token,
        batchSize: options.batchSize ?? EXPERIENCE_EMBEDDING_PREPARATION_BATCH_SIZE,
        maxDurationMs: options.maxDurationMs ?? EXPERIENCE_EMBEDDING_PREPARATION_TIMEOUT_MS,
        embed: options.embed,
      });
      progress = {
        ...progressBase,
        prepared_chunks: preparation.prepared_chunks,
        remaining_chunks: preparation.remaining_chunks,
        newly_prepared_chunks: preparation.newly_prepared_chunks,
        previously_prepared_chunks: preparation.previously_prepared_chunks,
        prepared_chunk_keys: preparation.prepared_chunk_keys,
        next_chunk_keys: preparation.next_chunk_keys,
      };
    }

    if (progress.remaining_chunks > 0) {
      await completeIndexingExecution(source, lease, "indexing", workspace);
      return {
        source_id: sourceId,
        revision_id: revisionId,
        status: "indexing",
        stage: "embedding-preparation",
        progress,
        publication: null,
        next_action: "index",
      };
    }

    publicationAttempted = true;
    const { data, error } = await supabase.rpc("publish_experience_revision", {
      p_workspace_id: workspace.workspaceId,
      p_source_id: sourceId,
      p_revision_id: revisionId,
      p_plan_hash: frozenPlan.plan_hash,
      p_approved_content_hash: frozenPlan.approved_content_hash,
      p_expected_parent_count: frozenPlan.expected_parent_count,
      p_expected_child_count: frozenPlan.expected_child_count,
      p_chunking_version: frozenPlan.preparation_config.chunking_version,
      p_embedding_model: frozenPlan.preparation_config.embedding_model,
      p_embedding_task_type: frozenPlan.preparation_config.embedding_task_type,
      p_embedding_dimensions: frozenPlan.preparation_config.embedding_dimensions,
      p_execution_token: lease.execution_token,
    });
    if (error) {
      if (error.code === "40001" && error.message === "Experience publication candidate is stale") {
        throw staleCandidate();
      }
      throw new ExperienceApiError(
        isConflictLike(error) ? "index-publication-conflict" : "index-publication-failed",
        errorMessage(error),
        isConflictLike(error) ? 409 : 500,
      );
    }

    // Publication consumes the lease in the same transaction as the active switch.
    publicationAcknowledged = true;
    const parsedPublication = z.object({
      status: z.literal("indexed"),
      already_published: z.boolean(),
      revision_id: z.literal(revisionId),
      active_revision_id: z.literal(revisionId),
      parent_count: z.literal(frozenPlan.expected_parent_count),
      child_count: z.literal(frozenPlan.expected_child_count),
      plan_hash: z.literal(frozenPlan.plan_hash),
    }).passthrough().safeParse(firstRow<Record<string, unknown>>(data) ?? data);
    if (!parsedPublication.success) {
      throw new ExperienceApiError("index-publication-response-invalid", "Publication could not be confirmed. Refresh the source before retrying.", 502);
    }
    const publication = parsedPublication.data;

    return {
      source_id: sourceId,
      revision_id: revisionId,
      status: "indexed",
      already_published: publication.already_published,
      stage: "published",
      progress,
      publication,
      next_action: null,
    };
  } catch (error) {
    if (!publicationAcknowledged) {
      try {
        await completeIndexingExecution(source, lease,
          publicationAttempted ? (alreadyIndexed ? "indexed" : "approved") : "failed",
          workspace, {
            stage: "indexing",
            code: safeCode(error),
            message: safeMessage(error, "Indexing failed."),
            recoverable_action: error instanceof ExperienceApiError && error.code === "index-candidate-stale"
              ? "refresh-source" : "retry-index",
          });
      } catch {
        // Preserve the original error. A changed/expired lease is left untouched.
      }
    }
    throw error;
  }
}

export async function createDraftFromApprovedRevision(sourceId: string, body: unknown = {}, workspace: WorkspaceContext) {
  const supabase = workspace.client;
  let request: z.infer<typeof CreateDraftFromApprovedRequestSchema>;
  try {
    request = CreateDraftFromApprovedRequestSchema.parse(body ?? {});
  } catch (error) {
    if (error instanceof z.ZodError) {
      throwDraftValidation(zodFieldErrors(error));
    }
    throw error;
  }

  const source = await getSourceRow(sourceId, workspace);
  const approvedRevisionId = request.approved_revision_id ?? source.latest_approved_revision_id ?? source.active_revision_id;
  if (!approvedRevisionId) {
    throw new ExperienceApiError("approved-revision-required", "An approved experience revision is required before creating an edit draft.", 409);
  }

  const approvedRow = await getRevisionRow(approvedRevisionId, sourceId, workspace);
  if (!isAcceptedRevisionStatus(approvedRow.status) || !approvedRow.approved_json || !approvedRow.approved_content_hash) {
    throw new ExperienceApiError("revision-not-approved", "Only retained approved revisions can be used to create an edit draft.", 409);
  }

  const snapshot = await getSnapshotForRevisionRow(source, approvedRow, workspace);
  const approvedRevision = parseCanonicalExperienceRevision(approvedRow.approved_json);
  const approvedHash = hashCanonicalRevisionContent(approvedRevision);
  if (approvedHash !== approvedRow.approved_content_hash) {
    throw new ExperienceApiError("approved-hash-mismatch", "Retained approved revision hash does not match its content.", 409);
  }

  const draftRevisionId = crypto.randomUUID();
  const draft = parseCanonicalExperienceRevision({
    ...approvedRevision,
    revision: {
      ...approvedRevision.revision,
      revision_id: draftRevisionId,
      status: "draft",
      draft_version: 1,
      approved_content_hash: null,
    },
  });
  const draftJson = {
    canonical_revision: draft,
    parsing_checkpoints: [
      {
        stage: "canonical-validation",
        status: "completed",
        detail: {
          source_refs_resolved: true,
          cloned_from_approved_revision_id: approvedRevisionId,
          cloned_from_approved_content_hash: approvedRow.approved_content_hash,
        },
      },
    ],
    source_warnings: snapshot.warnings,
    omitted_block_coverage: buildCoverageReport(snapshot, draft),
  };

  const { data, error } = await supabase.rpc("create_experience_draft_from_approved", {
    p_workspace_id: workspace.workspaceId,
    p_source_id: sourceId,
    p_approved_revision_id: approvedRevisionId,
    p_new_revision_id: draftRevisionId,
    p_draft_json: draftJson,
    p_draft_version: 1,
  });
  if (error) {
    const message = errorMessage(error);
    if (error.code === "40001" || message.toLowerCase().includes("conflict")) {
      throw new ExperienceApiError("draft-create-conflict", message, 409);
    }
    throw new ExperienceApiError("draft-create-failed", message, 500);
  }

  const draftRow = (firstRow<RevisionRow>(data) ?? (data as RevisionRow | null)) || {
    id: draftRevisionId,
    draft_version: 1,
  };
  return {
    source_id: sourceId,
    revision_id: draftRow.id,
    draft_version: draftRow.draft_version,
    cloned_from_revision_id: approvedRevisionId,
    cloned_from_content_hash: approvedRow.approved_content_hash,
    next_action: "review",
  };
}

export async function getExperienceRevisionExport(sourceId: string, revisionId: string, workspace: WorkspaceContext) {
  const source = await getSourceRow(sourceId, workspace);
  const revisionRow = await getRevisionRow(revisionId, sourceId, workspace);
  if (!isAcceptedRevisionStatus(revisionRow.status) || !revisionRow.approved_json || !revisionRow.approved_content_hash) {
    throw new ExperienceApiError("revision-export-unavailable", "Only retained approved revisions can be exported.", 409);
  }

  const snapshot = await getSnapshotForRevisionRow(source, revisionRow, workspace);
  const approvedRevision = parseCanonicalExperienceRevision(revisionRow.approved_json);
  const contentHash = hashCanonicalRevisionContent(approvedRevision);
  if (contentHash !== revisionRow.approved_content_hash) {
    throw new ExperienceApiError("approved-hash-mismatch", "Retained approved revision hash does not match its content.", 409);
  }

  return StructuredExperienceExportSchema.parse({
    revision: approvedRevision,
    source_blocks: snapshot.blocks,
    content_hash: contentHash,
    exported_at: new Date().toISOString(),
    resolved_source_refs: resolveRevisionSourceReferences(snapshot, approvedRevision),
    configuration_versions: {
      schema: approvedRevision.schema_version,
      parser: snapshot.parser_version,
      prompt: approvedRevision.revision.prompt_version,
      model: approvedRevision.revision.model_version,
      chunking: null,
      embedding: null,
    },
  });
}

export async function getExperienceSourceFile(sourceId: string, workspace: WorkspaceContext) {
  const source = await getSourceRow(sourceId, workspace);
  const bytes = await downloadPrivateSource(source, workspace);
  return {
    source_id: sourceId,
    file_name: source.original_file_name,
    file_type: source.original_file_type || "application/octet-stream",
    file_size: source.original_file_size,
    bytes,
  };
}

export async function deleteExperienceSource(sourceId: string, workspace: WorkspaceContext) {
  const supabase = workspace.client;
  const { data, error } = await supabase.rpc("delete_experience_source", {
    p_workspace_id: workspace.workspaceId,
    p_source_id: sourceId,
  });
  if (error) {
    const message = errorMessage(error);
    // P0002: the source is unknown or in another workspace (the workspace check reports both alike).
    if (error.code === "40001" || error.code === "P0002" || message.toLowerCase().includes("unavailable")) {
      throw new ExperienceApiError("source-not-found", "Experience source was not found.", 404);
    }
    throw new ExperienceApiError("source-delete-failed", message, 500);
  }

  const deletion = (firstRow<Record<string, unknown>>(data) ?? (data as Record<string, unknown> | null)) || {};
  const storageBucket = typeof deletion.storage_bucket === "string" ? deletion.storage_bucket : "";
  const storagePath = typeof deletion.storage_path === "string" ? deletion.storage_path : "";
  if (!storageBucket || !storagePath) {
    throw new ExperienceApiError("source-storage-metadata-missing", "Experience source storage metadata is missing.", 500);
  }

  const { error: storageError } = await supabase.storage.from(storageBucket).remove([storagePath]);
  if (storageError) {
    const cleanupError = {
      stage: "storage-cleanup",
      code: "source-storage-delete-failed",
      message: errorMessage(storageError),
      recoverable_action: "retry-delete",
    };
    await updateSourceCleanupStatus(sourceId, "cleanup-pending", cleanupError, workspace);
    return {
      source_id: sourceId,
      status: "cleanup-pending",
      deleted: false,
      cleanup_pending: true,
      cleanup_error: cleanupError,
      storage: {
        bucket: storageBucket,
        path: storagePath,
      },
      database: deletion,
      next_action: "retry-delete",
    };
  }

  await updateSourceCleanupStatus(sourceId, "deleted", null, workspace);
  return {
    source_id: sourceId,
    status: "deleted",
    deleted: true,
    cleanup_pending: false,
    cleanup_error: null,
    storage: {
      bucket: storageBucket,
      path: storagePath,
    },
    database: deletion,
    next_action: null,
  };
}
