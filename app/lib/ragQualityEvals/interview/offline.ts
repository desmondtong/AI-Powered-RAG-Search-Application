/**
 * Scripted interviews on the real graph, without a network. They check the control flow and the counting, not how good
 * an interviewer's questions are: the questions, the choices and the answers all come from code.
 */
import type { JdFitModelClient } from "../../jdFit/generation";
import type { RagEvalFixture } from "../fixtureSchema";
import { runAgent } from "./agent";
import { requirementText, saidNo, type InterviewOutcome } from "./arms";
import { INTERVIEWEE_PHRASES, compose, type Interviewee } from "./interviewee";
import { foreignParagraphs } from "./measures";

export interface OfflineInterviewReport {
  kind: "harness-check";
  status: "pass" | "fail";
  people: Array<{ fixture_id: string; questions: number; facts_saved: number; questions_after_no: number; problems: string[]; interview: InterviewOutcome }>;
}

interface PromptData {
  allowed_actions: string[];
  requirement: { id: string } | null;
  conversation: Array<{ answer_id: string; answer: string }>;
  next_requirement: { id: string } | null;
}

/** Tells one card per question, in order, whatever is asked. */
function scriptedPerson(): Interviewee {
  const given = new Set<string>();
  return {
    answer: async (gap) => {
      const next = gap.cards.find((card) => (card.kind === "opening" || card.kind === "detail") && !given.has(card.id));
      const answer = compose(gap, new Set(next ? [next.id] : []), given);
      for (const id of answer.card_ids) given.add(id);
      return { ...answer, leading: false };
    },
  };
}

/** Follows up until the person has nothing to add, and takes a no for a no. */
function scriptedModel(fixture: RagEvalFixture): JdFitModelClient {
  const gaps = fixture.interview!.gaps;
  const fixed = new Set<string>(Object.values(INTERVIEWEE_PHRASES));
  return {
    models: {
      generateContent: async ({ contents }) => {
        const data = JSON.parse(/BEGIN_INTERVIEW_JSON\n([\s\S]*?)\nEND_INTERVIEW_JSON/.exec(contents)![1]) as PromptData;
        const told = data.conversation.filter(({ answer }) => !fixed.has(answer));
        const last = data.conversation.at(-1);
        const gap = data.requirement && gaps[Number(data.requirement.id.slice(1)) - 1];
        const cards = gap ? gap.cards.filter((card) => told.some(({ answer }) => answer.includes(card.text))).map((card) => card.id) : [];
        const no = gap !== null && saidNo(gap, [{ requirement: gap.requirement, answer_kind: last!.answer === INTERVIEWEE_PHRASES.no_experience ? "no_experience" : "cards", card_ids: cards } as never]);
        const action = !no && last && !fixed.has(last.answer) && data.allowed_actions.includes("follow_up") ? "follow_up" : data.next_requirement ? "move_on" : "finish";
        const about = action === "follow_up" ? data.requirement! : action === "move_on" ? data.next_requirement! : null;
        const reply = {
          ...(last ? { answer_kind: no ? "no_experience" : fixed.has(last.answer) ? "unclear" : "experience", keep: told.map((item) => item.answer_id), stand_alone: told.map((item) => item.answer_id), experience: null } : {}),
          action,
          question_about: about?.id ?? null,
          question: about && (action === "follow_up" ? "What was your own part in that?" : "What have you done with this, or with anything close to it?"),
        };
        return { text: JSON.stringify(reply), candidates: [{ finishReason: "STOP" }] };
      },
    },
  };
}

export async function runOfflineInterviews(fixtures: RagEvalFixture[]): Promise<OfflineInterviewReport> {
  const people: OfflineInterviewReport["people"] = [];
  for (const fixture of fixtures.filter((item) => item.interview)) {
    const interview = await runAgent({ fixture, interviewee: scriptedPerson(), client: scriptedModel(fixture), search: async () => [], readActiveContent: async () => [], clock: () => 0 });
    const saved = interview.sections.flatMap((section) => section.answers);
    const problems: string[] = [];
    for (const gap of fixture.interview!.gaps) {
      const about = interview.exchanges.filter((exchange) => exchange.requirement === gap.requirement);
      if (about.length === 0) problems.push(`"${requirementText(fixture, gap.requirement)}" was never asked about.`);
      const said = about.filter((exchange) => exchange.card_ids.length > 0).map((exchange) => exchange.answer);
      const expected = saidNo(gap, about) ? [] : said;
      const wrong = said.filter((answer) => expected.includes(answer) !== saved.includes(answer));
      if (wrong.length > 0) problems.push(`Notes about "${gap.requirement}" do not match what was said.`);
    }
    if (foreignParagraphs(fixture, saved, "", []).length > 0) problems.push("The notes hold text the person did not say.");
    const after = interview.exchanges.filter((exchange) => exchange.after_no).length;
    if (after > 0) problems.push(`${after} question(s) followed a no.`);
    people.push({ fixture_id: fixture.fixture_id, questions: interview.exchanges.length, facts_saved: saved.length, questions_after_no: after, problems, interview });
  }
  return { kind: "harness-check", status: people.every((person) => person.problems.length === 0) ? "pass" : "fail", people };
}

export function renderOfflineInterviews(report: OfflineInterviewReport) {
  return [
    "",
    `## Scripted interviews: ${report.status.toUpperCase()}`,
    "",
    "Harness checks: questions and answers are scripted, so these numbers say nothing about the interviewer's quality.",
    "",
    "| Person | Questions | Answers saved | Questions after a no | Problems |",
    "| --- | --- | --- | --- | --- |",
    ...report.people.map((person) => `| ${person.fixture_id} | ${person.questions} | ${person.facts_saved} | ${person.questions_after_no} | ${person.problems.join(" ") || "none"} |`),
    "",
  ].join("\n");
}
