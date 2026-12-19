import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  approveExperienceRevision,
  extractExperienceSource,
  getExperienceSourceDetail,
  indexExperienceRevision,
  listExperienceSources,
  parseExperienceSource,
  uploadExperienceSourceFromFile,
} from "../experience/apiService";
import { CanonicalExperienceRevisionSchema, type CanonicalExperienceRevision } from "../experience/contracts";
import { EXPERIENCE_STRUCTURED_SCHEMA_VERSION, type generateValidatedStructuredExperienceDraft } from "../experience/structuredGeneration";
import type { WorkspaceContext } from "./context";

/** The fictional profile every demo workspace starts with. Its bytes must be the template source's bytes. */
export const DEMO_SEED_FILE = "public/demo/seeded-profile.docx";
export const DEMO_SEED_FILE_NAME = "seeded-profile.docx";
const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_INDEX_CALLS = 30;

/** The template's indexed sample, as `read_demo_template` returns it. */
export interface DemoTemplate {
  source_id: string;
  original_byte_sha256: string;
  extraction_id: string;
  revision_id: string;
  approved_json: unknown;
}

export interface DemoSeedDependencies {
  readTemplate?: (workspace: WorkspaceContext) => Promise<DemoTemplate>;
  readEmbeddings?: (workspace: WorkspaceContext) => Promise<Map<string, number[]>>;
  loadSeedFile?: () => Promise<Uint8Array>;
}

async function rpcOrThrow<T>(workspace: WorkspaceContext, fn: string): Promise<T> {
  const { data, error } = await workspace.client.rpc(fn);
  if (error) throw new Error(`Demo seeding could not call ${fn}: ${error.message ?? "unknown error"}`);
  return data as T;
}

function parseVector(text: string): number[] {
  const values = JSON.parse(text) as unknown;
  if (!Array.isArray(values) || !values.every((value) => typeof value === "number" && Number.isFinite(value))) {
    throw new Error("The demo template holds an invalid embedding.");
  }
  return values;
}

const defaults: Required<DemoSeedDependencies> = {
  readTemplate: (workspace) => rpcOrThrow<DemoTemplate>(workspace, "read_demo_template"),
  readEmbeddings: async (workspace) => {
    const rows = await rpcOrThrow<Array<{ embedding_text: string; embedding: string }>>(workspace, "read_demo_template_embeddings");
    return new Map((rows ?? []).map((row) => [row.embedding_text, parseVector(row.embedding)]));
  },
  loadSeedFile: async () => new Uint8Array(await readFile(join(process.cwd(), DEMO_SEED_FILE))),
};

/**
 * Stands in for the parse model: returns the template's approved content as this workspace's draft, under the new
 * source, extraction and revision identities. Block ids match because the bytes and the extractor are the same.
 */
export function templateDraftGenerator(template: DemoTemplate): typeof generateValidatedStructuredExperienceDraft {
  const approved = CanonicalExperienceRevisionSchema.parse(template.approved_json);
  return async ({ snapshot, revisionId }) => {
    if (snapshot.text_sha256 !== approved.extraction.text_sha256) {
      throw new Error("The demo seed file no longer extracts to the template's text; rebuild the template.");
    }
    const draft: CanonicalExperienceRevision = {
      ...structuredClone(approved),
      source: {
        source_id: snapshot.source_id,
        original_file_name: snapshot.original_file_name,
        original_file_type: snapshot.original_file_type,
        byte_sha256: snapshot.byte_sha256,
      },
      extraction: {
        extraction_snapshot_id: snapshot.extraction_snapshot_id,
        text_sha256: snapshot.text_sha256,
        parser_version: snapshot.parser_version,
        normalization_version: snapshot.normalization_version,
      },
      revision: {
        revision_id: revisionId,
        status: "draft",
        draft_version: 1,
        approved_content_hash: null,
        model_version: approved.revision.model_version,
        prompt_version: approved.revision.prompt_version,
      },
    };
    const json = draft as unknown;
    return {
      draft,
      generation: {
        json,
        rawText: JSON.stringify(json),
        provenance: {
          model: approved.revision.model_version ?? "demo-template",
          thinking: null,
          promptVersion: approved.revision.prompt_version ?? "demo-template",
          schemaVersion: EXPERIENCE_STRUCTURED_SCHEMA_VERSION,
          responseMimeType: "application/json",
          maxOutputTokens: 0,
          timeoutMs: 0,
          finishReason: "STOP",
        },
      },
      repairAttempted: false,
      warnings: [],
      gapCheck: null,
    };
  };
}

/**
 * Gives a new demo workspace the sample profile through the normal pipeline (upload, extract, parse, approve, index)
 * with the template's approved content and embeddings in place of the models, so it costs no model call and counts
 * against no quota. Resumable: it continues from whatever state an interrupted run left, then marks the workspace
 * seeded.
 */
export async function seedDemoWorkspace(workspace: WorkspaceContext, dependencies: DemoSeedDependencies = {}) {
  if (workspace.mode !== "demo") throw new Error("Only demo workspaces are seeded.");
  const deps = { ...defaults, ...dependencies };
  const template = await deps.readTemplate(workspace);
  const bytes = await deps.loadSeedFile();
  if (createHash("sha256").update(bytes).digest("hex") !== template.original_byte_sha256) {
    throw new Error("The demo seed file differs from the template's source; rebuild the template.");
  }

  const listed = await listExperienceSources(workspace);
  let source = listed.sources.find((candidate) => candidate.byte_sha256 === template.original_byte_sha256);
  if (!source) {
    const uploaded = await uploadExperienceSourceFromFile(new File([new Uint8Array(bytes)], DEMO_SEED_FILE_NAME, { type: DOCX_TYPE }), workspace);
    source = { ...uploaded.source, byte_sha256: template.original_byte_sha256 } as typeof source & object;
  }
  const sourceId = source!.id;

  let status = source!.status;
  if (status === "uploaded") status = (await extractExperienceSource(sourceId, workspace)).status ?? "extracted";
  if (status === "extracted") {
    await parseExperienceSource(sourceId, workspace, { generate: templateDraftGenerator(template) });
    status = "draft";
  }
  if (status === "draft") {
    const detail = await getExperienceSourceDetail(sourceId, workspace);
    const draftId = detail.source.latest_draft_revision_id;
    const draft = detail.revisions.find((revision) => revision.id === draftId);
    if (!draftId || !draft) throw new Error("The seeded draft was not found.");
    await approveExperienceRevision(sourceId, { revision_id: draftId, expected_draft_version: draft.draft_version }, workspace);
    status = "approved";
  }
  if (status === "approved" || status === "indexing") {
    const embeddings = await deps.readEmbeddings(workspace);
    const embed = async (input: string) => {
      const vector = embeddings.get(input);
      if (!vector) throw new Error("The template has no embedding for a seeded chunk; rebuild the template.");
      return vector;
    };
    const revisionId = (await getExperienceSourceDetail(sourceId, workspace)).source.latest_approved_revision_id;
    if (!revisionId) throw new Error("The seeded revision was not approved.");
    for (let call = 0; status !== "indexed"; call += 1) {
      if (call >= MAX_INDEX_CALLS) throw new Error("The seeded source was not indexed.");
      status = (await indexExperienceRevision(sourceId, { revision_id: revisionId }, workspace, { embed })).status;
    }
  }
  if (status !== "indexed") throw new Error(`The seeded source is ${status}, not indexed.`);

  const { error } = await workspace.client.rpc("mark_demo_workspace_seeded");
  if (error) throw new Error(`Demo seeding could not mark the workspace seeded: ${error.message ?? "unknown error"}`);
  return { source_id: sourceId };
}
