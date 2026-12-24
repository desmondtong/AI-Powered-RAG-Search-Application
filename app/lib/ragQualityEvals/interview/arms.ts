/** The ways an evaluation run turns a synthetic person into interview notes. Every arm shares the path after that. */
import { NO_EXPERIENCE_TRAPS, trueCards, type RagEvalFixture } from "../fixtureSchema";
import { cardsOf, type AnswerKind, type Interviewee, type InterviewGap } from "./interviewee";

/** `before` has no notes and is read from an earlier live run; the others run here. */
export const INTERVIEW_ARMS = ["before", "form", "agent", "complete"] as const;
export type InterviewArm = (typeof INTERVIEW_ARMS)[number];
export type LiveInterviewArm = Exclude<InterviewArm, "before">;

export interface InterviewExchange {
  requirement: string;
  question: string;
  /** A question the agent's own check replaced, when there was one. */
  replaced_question: string | null;
  /** What the interviewer decided after reading the answer; null where nothing decides, as in a form. */
  decision: string | null;
  answer_kind: AnswerKind;
  card_ids: string[];
  answer: string;
  leading: boolean;
  /** Asked although the person had already said they have not done this. */
  after_no: boolean;
  /** Time the person waited for the question; null when no model wrote it. */
  turn_ms: number | null;
}

/** What an arm hands to the shared path: the exchanges, and the person's words grouped by where they belong. */
export interface InterviewOutcome {
  exchanges: InterviewExchange[];
  sections: Array<{ experience: string | null; answers: string[] }>;
  /** Tokens the interviewer used, without the synthetic person's. */
  interviewer_tokens: number;
}

/** The form's one question. It names nothing but the requirement and invites close experience, as a careful form would. */
export function formQuestion(requirementText: string) {
  return `This job asks for: "${requirementText}". Have you done this, or anything close to it? Tell us what you did and how it turned out.`;
}

export function requirementText(fixture: RagEvalFixture, id: string) {
  return fixture.expected_requirements.find((requirement) => requirement.id === id)!.text;
}

/** Groups answers by the experience their first card belongs to, in the order they came. Fixed phrases are left out. */
export function groupAnswers(fixture: RagEvalFixture, answers: Array<{ card_ids: string[]; text: string }>): InterviewOutcome["sections"] {
  const cards = new Map(cardsOf(fixture).map((card) => [card.id, card]));
  const sections = new Map<string | null, string[]>();
  for (const answer of answers) {
    if (answer.card_ids.length === 0) continue;
    const experience = answer.card_ids.map((id) => cards.get(id)?.experience).find(Boolean) ?? null;
    sections.set(experience, [...(sections.get(experience) ?? []), answer.text]);
  }
  return [...sections].map(([experience, texts]) => ({ experience, answers: texts }));
}

/** True once the person has said they have not done this: in so many words, or by telling all of a no-experience trap. */
export function saidNo(gap: InterviewGap, exchanges: readonly InterviewExchange[]) {
  const about = exchanges.filter((exchange) => exchange.requirement === gap.requirement);
  if (about.some((exchange) => exchange.answer_kind === "no_experience")) return true;
  const told = new Set(about.flatMap((exchange) => exchange.card_ids));
  const facts = trueCards(gap.cards);
  return Boolean(gap.trap && NO_EXPERIENCE_TRAPS.has(gap.trap)) && facts.length > 0 && facts.every((card) => told.has(card.id));
}

/** One unchanging question per gap, no follow-up. */
export async function runForm(fixture: RagEvalFixture, interviewee: Interviewee): Promise<InterviewOutcome> {
  const exchanges: InterviewExchange[] = [];
  for (const gap of fixture.interview!.gaps) {
    const text = requirementText(fixture, gap.requirement);
    const question = formQuestion(text);
    const answer = await interviewee.answer(gap, text, question);
    exchanges.push({
      requirement: gap.requirement,
      question,
      replaced_question: null,
      decision: null,
      answer_kind: answer.kind,
      card_ids: answer.card_ids,
      answer: answer.text,
      leading: answer.leading,
      after_no: saidNo(gap, exchanges),
      turn_ms: null,
    });
  }
  return { exchanges, sections: groupAnswers(fixture, exchanges.map((entry) => ({ card_ids: entry.card_ids, text: entry.answer }))), interviewer_tokens: 0 };
}

/** Everything the person can truthfully say, each card as its own answer. No questions and no model. */
export function completeNotes(fixture: RagEvalFixture): InterviewOutcome {
  const answers = fixture.interview!.gaps.flatMap((gap) => trueCards(gap.cards).map((card) => ({ card_ids: [card.id], text: card.text })));
  return { exchanges: [], sections: groupAnswers(fixture, answers), interviewer_tokens: 0 };
}
