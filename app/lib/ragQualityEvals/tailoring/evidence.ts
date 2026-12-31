/** A fixture as the tailor sees it: a request made of references, and reads that answer from memory. */
import { createHash } from "node:crypto";
import type { ApprovedExperienceSearchResult, ApprovedRevisionContentRow } from "../../experience/approvedSearch";
import { JdFitDeadline } from "../../jdFit/generation";
import type { TailorRequest } from "../../resumeTailor/contracts";
import { loadTailorEvidence, type TailorEvidence, type TailorReads } from "../../resumeTailor/evidence";
import type { TailoringFixture } from "./schema";

function uuid(seed: string) {
  const hex = createHash("sha256").update(seed).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const revisionOf = (fixture: TailoringFixture) => uuid(`${fixture.fixture_id}:revision`);
const sourceOf = (fixture: TailoringFixture) => uuid(`${fixture.fixture_id}:source`);
const experienceId = (id: string) => `experience-${id}`;
const chunkId = (passageId: string) => `chunk-${passageId}`;

export function fixtureRequest(fixture: TailoringFixture): TailorRequest {
  return {
    requirements: fixture.requirements.map((requirement) => ({
      requirement_id: requirement.id,
      text: requirement.text,
      importance: requirement.importance,
      fit: requirement.fit,
      key_terms: requirement.key_terms,
      evidence: requirement.evidence.map((id) => ({ revision_id: revisionOf(fixture), logical_experience_id: experienceId(id[0]), logical_chunk_id: chunkId(id) })),
    })),
  };
}

export function fixtureReads(fixture: TailoringFixture): TailorReads {
  const revision = revisionOf(fixture);
  const source = sourceOf(fixture);
  const field = (value: string | null) => (value === null ? null : { value });
  const hits = fixture.experiences.flatMap((experience) =>
    experience.passages.map((passage, index): ApprovedExperienceSearchResult => ({
      id: uuid(`${fixture.fixture_id}:${passage.id}`),
      parent_id: `parent-${experience.id}`,
      child_text: passage.text,
      embedding_text: passage.text,
      metadata: { source_span: { block_id: `block-${passage.id}`, start: 0, end: passage.text.length }, evidence_logical_ids: passage.kinds.map((kind) => `evidence-${passage.id}-${kind}`) },
      chunk_index: index,
      similarity: 1,
      source_id: source,
      revision_id: revision,
      approved_content_hash: `sha256:${revision}`,
      logical_experience_id: experienceId(experience.id),
      logical_parent_id: `parent-${experience.id}`,
      logical_chunk_id: chunkId(passage.id),
      parent: {
        id: `parent-${experience.id}`,
        source_document_id: source,
        source_file_name: `${fixture.fixture_id}.docx`,
        source_file_type: "docx",
        parent_text: experience.passages.map((item) => item.text).join("\n"),
        metadata: {},
        created_at: "2026-12-25T00:00:00.000Z",
        updated_at: "2026-12-25T00:00:00.000Z",
      },
    })),
  );
  const row: ApprovedRevisionContentRow = {
    id: revision,
    source_id: source,
    approved_json: {
      experiences: fixture.experiences.map((experience) => ({
        logical_id: experienceId(experience.id),
        type: experience.type,
        title: field(experience.title),
        organization: field(experience.organization),
        role: field(experience.role),
        period: experience.period && { start: field(experience.period.start), end: field(experience.period.end) },
        technologies: { value: experience.technologies },
        evidence_items: experience.passages.flatMap((passage) =>
          passage.kinds.map((kind) => ({ logical_id: `evidence-${passage.id}-${kind}`, kind, attribution: passage.attribution, activity_status: passage.activity_status, skills: passage.skills })),
        ),
      })),
    },
  };
  return {
    readPassages: async (experiences) => hits.filter((hit) => experiences.some((ref) => ref.revision_id === hit.revision_id && ref.logical_experience_id === hit.logical_experience_id)),
    labelLookup: async (revisionIds) => (revisionIds.includes(revision) ? [row] : []),
  };
}

export const fixtureEvidence = (fixture: TailoringFixture): Promise<TailorEvidence> => loadTailorEvidence(fixtureRequest(fixture), fixtureReads(fixture), new JdFitDeadline(60_000));

/** The handle a fixture passage got in a run's evidence. */
export function handleOf(evidence: TailorEvidence, passageId: string) {
  const handle = evidence.passages.find((passage) => passage.citation.logical_chunk_id === chunkId(passageId))?.handle;
  if (!handle) throw new Error(`Passage ${passageId} is not in the evidence.`);
  return handle;
}
export const passageIdOf = (logicalChunkId: string | null) => (logicalChunkId ?? "").replace(/^chunk-/, "");
