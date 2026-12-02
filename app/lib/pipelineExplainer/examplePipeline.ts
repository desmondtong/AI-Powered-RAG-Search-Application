/**
 * Runs the real ingestion code over the running example (Node only; never imported by the page). The snapshot CLI
 * writes its output into `snapshot.json`, and `snapshot.test.ts` re-runs it to prove the committed snapshot still
 * matches the pipeline: extraction blocks, quote resolution outcomes, the parent and child plan and every embedding
 * text come from the same functions indexing uses.
 */
import { parseCanonicalExperienceRevision, resolveQuoteReferencesTolerantly } from "../experience/contracts";
import { buildExperienceExtractionSnapshot } from "../experience/extractionSnapshot";
import { buildExperienceChildPlan, buildExperienceParentPlan } from "../experience/parentPlanning";
import {
  EXPERIENCE_STRUCTURED_PROMPT_VERSION,
  buildStructuredExperienceDraft,
  type StructuredExperienceModelProposal,
} from "../experience/structuredGeneration";
import { EXAMPLE_FILE_NAME, EXAMPLE_PARAGRAPHS, EXAMPLE_QUOTES, RUNNING_SENTENCE } from "./example";
import type { ExplainerExample } from "./snapshotTypes";

const SOURCE_ID = "e0000000-0000-4000-8000-000000000001";
const SNAPSHOT_ID = "e0000000-0000-4000-8000-000000000002";
const REVISION_ID = "e0000000-0000-4000-8000-000000000003";

function blockId(index: number) {
  return `block-${String(index).padStart(4, "0")}`;
}

/** The structured proposal a parse model could return for the example: every block cited by a field or evidence item. */
function exampleProposal(): StructuredExperienceModelProposal {
  const whole = (block: number) => ({ block_id: blockId(block), quote: EXAMPLE_PARAGRAPHS[block - 1] });
  return {
    schema_version: "2",
    warnings: [],
    experiences: [
      {
        type: "project",
        title: { value: "Lumen Freight Dispatch Platform", source_refs: [{ block_id: blockId(1), quote: "Lumen Freight Dispatch Platform" }] },
        organization: { value: "Lumen Freight", source_refs: [{ block_id: blockId(2), quote: "Lumen Freight" }] },
        role: { value: "Backend Engineer", source_refs: [{ block_id: blockId(2), quote: "Backend Engineer" }] },
        period: {
          start: { value: "2022", source_refs: [{ block_id: blockId(2), quote: "2022" }] },
          end: { value: "2024", source_refs: [{ block_id: blockId(2), quote: "2024" }] },
          precision: "year",
        },
        technologies: {
          value: ["TypeScript", "Node.js", "PostgreSQL", "Apache Kafka"],
          source_refs: [
            { block_id: blockId(3), quote: "TypeScript" },
            { block_id: blockId(3), quote: "Node.js" },
            { block_id: blockId(4), quote: "PostgreSQL" },
            { block_id: blockId(6), quote: "Apache Kafka" },
          ],
        },
        context_refs: [whole(2)],
        evidence_items: [
          {
            kind: "contribution",
            summary: "Built TypeScript REST APIs on Node.js for carrier dispatch.",
            source_refs: [whole(3)],
            skills: ["TypeScript", "REST APIs", "Node.js"],
            attribution: "individual",
            activity_status: "completed",
          },
          {
            kind: "outcome",
            summary: "Cut dispatch search p95 latency from 900 ms to 120 ms.",
            source_refs: [whole(4)],
            skills: ["PostgreSQL", "composite indexes"],
            attribution: "individual",
            activity_status: "completed",
          },
          {
            kind: "responsibility",
            summary: "Mentored three junior engineers.",
            source_refs: [whole(5)],
            skills: ["code reviews"],
            attribution: "individual",
            activity_status: "completed",
          },
          {
            kind: "decision",
            summary: "Moved the dispatch event pipeline to Apache Kafka.",
            source_refs: [whole(6)],
            skills: ["Apache Kafka", "transactional outbox"],
            attribution: "individual",
            activity_status: "completed",
          },
          {
            kind: "responsibility",
            summary: "Wrote the on-call runbook.",
            source_refs: [whole(7)],
            skills: [],
            attribution: "individual",
            activity_status: "completed",
          },
        ],
      },
    ],
    block_dispositions: [],
  };
}

export function exampleExtractionSnapshot() {
  return buildExperienceExtractionSnapshot({
    sourceId: SOURCE_ID,
    extractionSnapshotId: SNAPSHOT_ID,
    originalFileName: EXAMPLE_FILE_NAME,
    originalFileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    byteSha256: "synthetic-example-bytes",
    segments: EXAMPLE_PARAGRAPHS.map((text) => ({ text })),
  });
}

export function exampleApprovedRevision() {
  const snapshot = exampleExtractionSnapshot();
  const draft = buildStructuredExperienceDraft({
    snapshot,
    proposal: exampleProposal(),
    revisionId: REVISION_ID,
    modelVersion: "synthetic-example",
    promptVersion: EXPERIENCE_STRUCTURED_PROMPT_VERSION,
  });
  return parseCanonicalExperienceRevision({ ...draft, revision: { ...draft.revision, status: "approved" } });
}

/** Builds the deterministic part of the snapshot from the real pipeline functions. */
export function buildExplainerExample(): ExplainerExample {
  const snapshot = exampleExtractionSnapshot();
  const revision = exampleApprovedRevision();
  const parentPlan = buildExperienceParentPlan({ snapshot, revision });
  const childPlan = buildExperienceChildPlan({ snapshot, revision, parentPlan });

  const resolutions = resolveQuoteReferencesTolerantly(
    snapshot,
    EXAMPLE_QUOTES.map((quote) => ({ block_id: blockId(quote.block), quote: quote.quote })),
  );

  return {
    file_name: EXAMPLE_FILE_NAME,
    blocks: snapshot.blocks.map((block) => ({ block_id: block.block_id, text: block.text })),
    quote_resolutions: EXAMPLE_QUOTES.map((quote, index) => {
      const resolved = resolutions[index];
      const block = snapshot.blocks.find((candidate) => candidate.block_id === resolved.block_id)!;
      return {
        id: quote.id,
        block_id: resolved.block_id,
        quote: quote.quote,
        resolution: resolved.resolution,
        start: resolved.span.start,
        end: resolved.span.end,
        text: block.text.slice(resolved.span.start, resolved.span.end),
      };
    }),
    parents: parentPlan.parents.map((parent) => ({
      logical_parent_id: parent.logical_parent_id,
      parent_text: parent.parent_text,
      spans: parent.source_spans.map((span) => ({ block_id: span.block_id, start: span.start, end: span.end })),
    })),
    children: childPlan.children.map((child) => ({
      logical_chunk_id: child.logical_chunk_id,
      block_id: child.source_span.block_id,
      start: child.source_span.start,
      end: child.source_span.end,
      child_text: child.child_text,
      embedding_text: child.embedding_text,
      headers: child.metadata.contextual_headers,
      evidence_kinds: child.metadata.evidence_kinds,
      running: child.child_text === RUNNING_SENTENCE,
    })),
    chunking: {
      child_target: childPlan.child_target_utf16_units,
      child_max: childPlan.child_max_utf16_units,
      parent_max: parentPlan.max_parent_utf16_units,
    },
  };
}
