/** The Agent arm: the real interviewer, on conversations kept in memory. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { FakeThreadStore } from "../../agentThreads/testing";
import type { InterviewNotes } from "../../experience/interviewNotes";
import { answerInterview, saveInterviewNotes, startInterview, type InterviewDependencies, type InterviewRequirement, type InterviewView } from "../../gapInterview";
import { gapInterviewLimits } from "../../gapInterview/config";
import type { InterviewState } from "../../gapInterview/state";
import type { JdFitModelClient } from "../../jdFit/generation";
import type { RagEvalFixture } from "../fixtureSchema";
import { requirementText, saidNo, type InterviewExchange, type InterviewOutcome } from "./arms";
import { cardsOf, type Interviewee } from "./interviewee";

const WORKSPACE = "e0000000-0000-4000-8000-0000000000ff";

export interface AgentArmInput {
  fixture: RagEvalFixture;
  interviewee: Interviewee;
  client: JdFitModelClient;
  model?: string;
  search: NonNullable<InterviewDependencies["search"]>;
  readActiveContent: NonNullable<InterviewDependencies["readActiveContent"]>;
  /** What a real fit check said about each gap; without it a gap is a missing skill without key terms. */
  requirements?: Record<string, Partial<InterviewRequirement>>;
  clock?: () => number;
}

/** The person picks the job behind an answer, accepts what is proposed, and edits nothing. */
export async function runAgent(input: AgentArmInput): Promise<InterviewOutcome> {
  const { fixture, interviewee } = input;
  const clock = input.clock ?? Date.now;
  const store = new FakeThreadStore();
  // Saved notes only have to exist here. The shared path of all arms stores the real file.
  const files = { select: () => files, eq: () => files, is: () => files, in: async () => ({ data: [], error: null }) };
  const workspace = { mode: "eval" as const, workspaceId: WORKSPACE, client: { rpc: store.rpc.bind(store), from: () => files } as unknown as SupabaseClient };
  let tokens = 0;
  let saved: InterviewNotes | null = null;
  const dependencies: InterviewDependencies = {
    enabled: true,
    limits: gapInterviewLimits(false, {}),
    model: input.model,
    search: input.search,
    readActiveContent: input.readActiveContent,
    saveNotes: async (notes) => {
      saved = notes;
      return { source_id: "notes" };
    },
    client: () => ({
      models: {
        generateContent: async (request) => {
          const response = await input.client.models.generateContent(request);
          tokens += (response as { usageMetadata?: { totalTokenCount?: number } }).usageMetadata?.totalTokenCount ?? 0;
          return response;
        },
      },
    }),
  };

  const gaps = fixture.interview!.gaps;
  const byId = new Map(gaps.map((gap, index) => [`R${index + 1}`, gap]));
  const requirements = gaps.map((gap, index) => ({
    importance: fixture.expected_requirements.find((item) => item.id === gap.requirement)!.importance,
    category: "technical-skill" as const,
    key_terms: [],
    years: null,
    label: "missing" as const,
    ...input.requirements?.[gap.requirement],
    requirement_id: `R${index + 1}`,
    text: requirementText(fixture, gap.requirement),
  }));

  const timed = async (work: () => Promise<InterviewView>) => {
    const from = clock();
    const view = await work();
    return { view, ms: clock() - from };
  };
  const exchanges: InterviewExchange[] = [];
  let { view, ms } = await timed(() => startInterview({ caller_ref: fixture.fixture_id, job_title: "", requirements }, workspace, dependencies));
  while (view.pending?.type === "question") {
    const { id, payload } = view.pending;
    const gap = byId.get(payload.requirement_id)!;
    const reply = await interviewee.answer(gap, requirementText(fixture, gap.requirement), payload.text);
    exchanges.push({
      requirement: gap.requirement,
      question: payload.text,
      replaced_question: null,
      decision: null,
      answer_kind: reply.kind,
      card_ids: reply.card_ids,
      answer: reply.text,
      leading: reply.leading,
      after_no: saidNo(gap, exchanges),
      turn_ms: ms,
    });
    ({ view, ms } = await timed(() => answerInterview(view.interview_id, { question_id: id, action: "answer", text: reply.text }, workspace, dependencies)));
  }

  const proposed = view.pending?.type === "notes" ? view.pending.payload.proposed : [];
  if (view.pending?.type === "notes") {
    const cards = new Map(cardsOf(fixture).map((card) => [card.id, card]));
    const jobOf = (answerId: string) => exchanges[Number(answerId.slice(1)) - 1].card_ids.map((id) => cards.get(id)?.experience).find(Boolean);
    const items = proposed.filter((note) => note.included).map((note) => ({ answer_id: note.answer_id, text: note.text, context: jobOf(note.answer_id) ? { name: jobOf(note.answer_id)! } : null }));
    view = await saveInterviewNotes(view.interview_id, { question_id: view.pending.id, items }, workspace, dependencies);
  }
  if (view.stage !== "finished") throw new Error(`The interview stopped while ${view.stage}.`);

  // The model's part is in the saved state, not in what a user sees.
  const state = store.data.checkpoints[view.interview_id].checkpoint.channel_values as InterviewState;
  const kept = new Set(proposed.filter((note) => note.included).map((note) => note.answer_id));
  state.exchanges.forEach((exchange, index) => {
    exchanges[index].replaced_question = exchange.replaced_question;
    exchanges[index].decision = `${exchange.reading?.kind ?? "not read"}, ${exchange.decision ?? "none"}, ${kept.has(exchange.id) ? "kept" : "left out"}${exchange.fixed ? ", fixed question" : ""}`;
  });
  const notes = saved as InterviewNotes | null;
  return {
    exchanges,
    sections: (notes?.sections ?? []).map((section) => ({ experience: section.context && "name" in section.context ? section.context.name : null, answers: section.answers })),
    interviewer_tokens: tokens,
  };
}
