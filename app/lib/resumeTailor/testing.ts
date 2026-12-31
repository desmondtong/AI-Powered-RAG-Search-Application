/** Evidence and scripted agents for tests. */
import type { ApprovedExperienceSearchResult, ApprovedRevisionContentRow } from "../experience/approvedSearch";
import type { TailorRequest } from "./contracts";
import type { JdFitModelClient } from "../jdFit/generation";
import type { CriticView } from "./critic";
import type { TailorReads } from "./evidence";
import type { Review } from "./verdict";

export const TEST_REVISION = "22222222-2222-4222-8222-222222222222";
const TEST_SOURCE = "11111111-1111-4111-8111-111111111111";

export interface TestPassage {
  text: string;
  attribution?: "individual" | "team" | "unspecified";
  status?: "completed" | "ongoing" | "planned" | "unspecified";
  kinds?: string[];
  skills?: string[];
}
export interface TestExperience {
  id: string;
  title?: string | null;
  organization?: string | null;
  role?: string | null;
  period?: [string, string] | null;
  technologies?: string[];
  passages: TestPassage[];
}

/** Reads over experiences held in memory; `calls` lists what was asked for. */
export function testReads(experiences: TestExperience[], options: { active?: boolean } = {}): TailorReads & { calls: string[] } {
  const calls: string[] = [];
  const hits = experiences.flatMap((experience) =>
    experience.passages.map((passage, index): ApprovedExperienceSearchResult => {
      const id = `${experience.id}-${index + 1}`;
      return {
        id: `row-${id}`,
        parent_id: `parent-${experience.id}`,
        child_text: passage.text,
        embedding_text: passage.text,
        metadata: { source_span: { block_id: `block-${id}`, start: 0, end: passage.text.length }, evidence_logical_ids: [`evidence-${id}`] },
        chunk_index: index,
        similarity: 1,
        source_id: TEST_SOURCE,
        revision_id: TEST_REVISION,
        approved_content_hash: "sha256:test",
        logical_experience_id: experience.id,
        logical_parent_id: `parent-${experience.id}`,
        logical_chunk_id: id,
        parent: { id: `parent-${experience.id}`, source_document_id: TEST_SOURCE, source_file_name: "career.docx", source_file_type: "docx", parent_text: "", metadata: {}, created_at: "", updated_at: "" },
      };
    }),
  );
  const field = (value: string | null | undefined) => (value ? { value } : null);
  const row: ApprovedRevisionContentRow = {
    id: TEST_REVISION,
    source_id: TEST_SOURCE,
    approved_json: {
      experiences: experiences.map((experience) => ({
        logical_id: experience.id,
        type: "general-experience",
        title: field(experience.title === undefined ? "Checkout Work" : experience.title),
        organization: field(experience.organization),
        role: field(experience.role),
        period: experience.period && { start: field(experience.period[0]), end: field(experience.period[1]) },
        technologies: { value: experience.technologies ?? [] },
        evidence_items: experience.passages.flatMap((passage, index) =>
          (passage.kinds ?? ["contribution"]).slice(0, 1).map((kind) => ({
            logical_id: `evidence-${experience.id}-${index + 1}`,
            kind,
            attribution: passage.attribution ?? "individual",
            activity_status: passage.status ?? "completed",
            skills: passage.skills ?? [],
          })),
        ),
      })),
    },
  };
  return {
    calls,
    readPassages: async (refs) => {
      calls.push(...refs.map((ref) => `${ref.revision_id}|${ref.logical_experience_id}`));
      if (options.active === false) return [];
      return hits.filter((hit) => refs.some((ref) => ref.revision_id === hit.revision_id && ref.logical_experience_id === hit.logical_experience_id));
    },
    labelLookup: async () => [row],
  };
}

/** One requirement per entry, citing passages such as `job-1`. */
export function testRequest(requirements: Array<{ text?: string; fit?: "strong" | "partial"; key_terms?: string[]; cites: string[]; revision?: string }>): TailorRequest {
  return {
    requirements: requirements.map((item, index) => ({
      requirement_id: `R${index + 1}`,
      text: item.text ?? "Payment systems",
      importance: "required",
      fit: item.fit ?? "strong",
      key_terms: item.key_terms ?? [],
      evidence: item.cites.map((id) => ({ revision_id: item.revision ?? TEST_REVISION, logical_experience_id: id.replace(/-\d+$/, ""), logical_chunk_id: id })),
    })),
  };
}

type ScriptedReply = unknown | ((view: Record<string, unknown>, request: Parameters<JdFitModelClient["models"]["generateContent"]>[0]) => unknown);

/** A model that gives the scripted replies in order. An Error is thrown; "stall" never answers. */
export function scriptedClient(replies: ScriptedReply[]) {
  const requests: Array<Parameters<JdFitModelClient["models"]["generateContent"]>[0]> = [];
  const client: JdFitModelClient = {
    models: {
      generateContent: async (request) => {
        const reply = replies[requests.length];
        requests.push(request);
        if (requests.length > replies.length) throw new Error("The script has no more replies.");
        const value = typeof reply === "function" ? reply(viewOf(request.contents), request) : reply;
        if (value instanceof Error) throw value;
        if (value === "stall") return new Promise(() => {});
        return { text: typeof value === "string" ? value : JSON.stringify(value), candidates: [{ finishReason: "STOP" }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10, thoughtsTokenCount: 5 } };
      },
    },
  };
  return { client, requests };
}

/** The data part of a prompt. */
export function viewOf(contents: string): Record<string, unknown> {
  return JSON.parse(/BEGIN_(TAILOR|REVIEW)_JSON\n([\s\S]*?)\nEND_\1_JSON/.exec(contents)![2]) as Record<string, unknown>;
}

export const bullet = (text: string, handles: string[], requirement_ids = ["R1"]) => ({ text, evidence_handles: handles, requirement_ids });

/** The critic's reply for a bullet it finds true: one claim, proven by the whole first cited passage. */
export function approval(view: CriticView): Review {
  const passage = view.passages.find((item) => item.cited)!;
  return { claims: [{ words: view.bullet, verdict: "supported", handle: passage.handle, quote: passage.text, note: "Said." }], relevance: view.requirements.map(({ id }) => ({ requirement_id: id, relevant: true, note: "Fits." })) };
}

/** The same reply with one claim objected to. */
export const objection = (view: CriticView, words: string, verdict: Exclude<Review["claims"][number]["verdict"], "supported">): Review => {
  const review = approval(view);
  return { ...review, claims: [...review.claims, { ...review.claims[0], words, verdict, note: `Not ${words}.` }] };
};

/** Two scripted agents. The writer replies in order; the critic answers per bullet, since reviews run in parallel. */
export function scriptedAgents(writer: ScriptedReply[], critic: (view: CriticView, attempt: number) => unknown) {
  const seen = { writer: [] as Record<string, unknown>[], critic: [] as CriticView[], running: 0, most: 0 };
  const writing = scriptedClient(writer);
  const client: JdFitModelClient = {
    models: {
      generateContent: async (request) => {
        if (request.contents.includes("BEGIN_TAILOR_JSON")) {
          seen.writer.push(viewOf(request.contents));
          return writing.client.models.generateContent(request);
        }
        const view = viewOf(request.contents) as unknown as CriticView;
        seen.critic.push(view);
        seen.most = Math.max(seen.most, ++seen.running);
        await new Promise((resolve) => setTimeout(resolve, 1));
        seen.running -= 1;
        const value = critic(view, seen.critic.filter((item) => item.bullet === view.bullet).length);
        if (value instanceof Error) throw value;
        return { text: JSON.stringify(value), candidates: [{ finishReason: "STOP" }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10 } };
      },
    },
  };
  return { client, seen };
}
