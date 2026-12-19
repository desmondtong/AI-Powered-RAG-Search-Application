/**
 * Builds the demo template workspace: runs the real pipeline (upload, extract, parse with the model, approve, index)
 * on the fictional seeded profile, as the service role, into workspace 00000000-0000-0000-0000-000000000002. New demo
 * workspaces replay this source without model calls (demoSeed.ts). Owner-only tool; run it once after the migration
 * and again whenever the seeded profile, the parse prompt or the chunking changes.
 *
 *   npm run demo:template                    build (refuses when the template already holds a source)
 *   npm run demo:template -- --replace       delete the template's sources first, then build
 *   npm run demo:template -- write-samples   regenerate public/demo/*.docx from demoSamples.ts
 */
import { writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  approveExperienceRevision,
  deleteExperienceSource,
  extractExperienceSource,
  getExperienceSourceDetail,
  indexExperienceRevision,
  listExperienceSources,
  parseExperienceSource,
  saveExperienceDraft,
  uploadExperienceSourceFromFile,
} from "../../experience/apiService";
import { searchApprovedExperienceEvidenceHybrid } from "../../experience/approvedSearch";
import { buildMinimalDocx } from "../../ragQualityEvals/docxWriter";
import { getSupabaseAdminClient } from "../../supabaseServer";
import { TEMPLATE_WORKSPACE_ID } from "../constants";
import { scopeOf, serviceWorkspace } from "../context";
import { DEMO_SAMPLES } from "../demoSamples";
import { DEMO_SEED_FILE, DEMO_SEED_FILE_NAME } from "../demoSeed";

const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function writeSamples() {
  for (const [name, paragraphs] of Object.entries(DEMO_SAMPLES)) {
    const path = join(process.cwd(), "public/demo", name);
    await writeFile(path, buildMinimalDocx([...paragraphs]));
    console.log(`wrote ${path}`);
  }
}

async function build(replace: boolean) {
  if (process.env.PUBLIC_DEMO === "true") throw new Error("Build the template from an owner environment, not the demo service.");
  const workspace = serviceWorkspace("template", TEMPLATE_WORKSPACE_ID, getSupabaseAdminClient());

  const existing = (await listExperienceSources(workspace)).sources;
  if (existing.length > 0 && !replace) {
    throw new Error(`The template already holds ${existing.length} source(s). Rerun with --replace to rebuild it.`);
  }
  for (const source of existing) {
    await deleteExperienceSource(source.id, workspace);
    console.log(`deleted template source ${source.id}`);
  }

  const bytes = await readFile(join(process.cwd(), DEMO_SEED_FILE));
  const uploaded = await uploadExperienceSourceFromFile(new File([new Uint8Array(bytes)], DEMO_SEED_FILE_NAME, { type: DOCX_TYPE }), workspace);
  const sourceId = uploaded.source.id;
  console.log(`uploaded ${sourceId}`);
  const extracted = await extractExperienceSource(sourceId, workspace);
  console.log(`extracted ${extracted.extraction.blocks} blocks`);
  const parsed = await parseExperienceSource(sourceId, workspace);
  console.log(`parsed draft ${parsed.revision_id}`);

  // Approve as a reviewer would: exclude blocks the parse left unassigned (the title and the fictional-profile note)
  // and acknowledge extraction warnings.
  let version = parsed.draft_version;
  const unassigned = parsed.omitted_block_coverage.unreferencedBlocks;
  if (unassigned.length > 0 || extracted.extraction.warnings.length > 0) {
    const detail = await getExperienceSourceDetail(sourceId, workspace);
    const row = detail.revisions.find((revision) => revision.id === parsed.revision_id);
    const canonical = (row?.draft_json as { canonical_revision?: Record<string, unknown> } | null)?.canonical_revision as
      | { block_dispositions?: Array<{ block_id: string; disposition: string; reason?: string }> }
      | undefined;
    if (!canonical) throw new Error("The parsed draft was not found.");
    const saved = await saveExperienceDraft(
      sourceId,
      {
        revision_id: parsed.revision_id,
        expected_draft_version: version,
        draft: {
          ...canonical,
          block_dispositions: [
            ...(canonical.block_dispositions ?? []),
            ...unassigned.map((blockId) => ({ block_id: blockId, disposition: "structural", reason: "Title or demo note." })),
          ],
          review_acknowledgements: { warnings: extracted.extraction.warnings.length > 0, unassigned_blocks: false },
        },
      },
      workspace,
    );
    version = saved.draft_version;
    console.log(`marked ${unassigned.length} unassigned block(s) structural`);
  }
  const approved = await approveExperienceRevision(sourceId, { revision_id: parsed.revision_id, expected_draft_version: version }, workspace);
  console.log(`approved ${approved.revision_id}`);

  for (let call = 1; ; call += 1) {
    if (call > 30) throw new Error("The template source was not indexed after 30 index calls.");
    const result = await indexExperienceRevision(sourceId, { revision_id: approved.revision_id }, workspace);
    if (result.status === "indexed") break;
  }
  console.log("indexed");

  const hits = await searchApprovedExperienceEvidenceHybrid("TypeScript REST APIs and PostgreSQL performance", {
    matchCount: 5,
    workspace: scopeOf(workspace),
  });
  if (hits.length === 0 || hits.some((hit) => hit.source_id !== sourceId)) {
    throw new Error("A template-workspace search did not return the template's passages.");
  }
  console.log(`template search returned ${hits.length} passage(s) from ${sourceId}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "write-samples") return writeSamples();
  return build(args.includes("--replace"));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
