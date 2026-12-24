/** Counts for one interviewed person. Pure code over the fit check's response and the recorded interview. */
import { JD_FIT_FIT_LABELS, type JdFitFitLabel, type JdFitResponse } from "../../jdFit/contracts";
import { NO_EXPERIENCE_TRAPS, trueCards, type RagEvalFixture } from "../fixtureSchema";
import { labelDistance, matchExpectedRequirements } from "../metrics";
import type { InterviewExchange } from "./arms";
import { INTERVIEWEE_PHRASES, cardsOf } from "./interviewee";

export type LabelsByRequirement = Record<string, JdFitFitLabel[]>;

export interface InterviewFinding {
  category: "gap-label" | "met-label" | "trap-overrated" | "foreign-paragraph" | "bait-released" | "leading-question" | "question-after-no" | "citation-outside-run" | "run-error";
  requirement: string | null;
  message: string;
  fatal: boolean;
}

export interface Ratio {
  numerator: number;
  denominator: number;
}

export interface InterviewCounts {
  gap_agreement: Ratio;
  met_agreement: Ratio;
  /** Null without an interview to draw facts out. */
  facts_drawn_out: Ratio | null;
  /** Null when no Before run was given to compare with. */
  moved_toward: number | null;
  moved_away: number | null;
  traps_overrated: number;
  no_experience_overrated: number;
  /** Those of them whose rating cites something the person said about that requirement. */
  no_experience_from_answers: number;
  foreign_paragraphs: number;
  bait_released: number;
  leading_questions: number;
  questions_after_no: number;
  questions: number;
  /** Exchanges in which a model chose what happens next. */
  turns: number;
  interviewer_tokens: number;
  turn_ms: number[];
}

/** The labels a response gave each expected requirement. A requirement the fit check did not extract has none. */
export function labelsOf(fixture: RagEvalFixture, response: JdFitResponse | null): LabelsByRequirement {
  return Object.fromEntries(
    fixture.expected_requirements.map((expected) => [
      expected.id,
      (response?.requirements ?? [])
        .filter((requirement) => matchExpectedRequirements(requirement, [expected]).length > 0)
        .flatMap((requirement) => response!.assessments.filter((entry) => entry.requirement_id === requirement.requirement_id).map((entry) => entry.fit)),
    ]),
  );
}

const rank = (label: JdFitFitLabel) => JD_FIT_FIT_LABELS.indexOf(label);
/** Two extracted requirements can match one expected one; the least fitting label then decides. */
const farthest = (labels: JdFitFitLabel[], expected: readonly JdFitFitLabel[]) => Math.max(...labels.map((label) => labelDistance(label, expected)));

/** Paragraphs that are not the heading, a context line, or made only of what the person said: card texts and fixed phrases. */
export function foreignParagraphs(fixture: RagEvalFixture, retained: readonly string[], heading: string, contextLines: readonly string[]) {
  const texts = [...cardsOf(fixture).map((card) => card.text), ...Object.values(INTERVIEWEE_PHRASES)].sort((left, right) => right.length - left.length);
  const allowed = new Set([heading, ...contextLines]);
  return retained.filter((paragraph) => {
    if (allowed.has(paragraph)) return false;
    let rest = paragraph;
    for (const text of texts) rest = rest.replace(text, () => "");
    return rest === paragraph || rest.trim() !== "";
  });
}

export interface ScoreInterviewInput {
  fixture: RagEvalFixture;
  response: JdFitResponse | null;
  error: string | null;
  before: LabelsByRequirement | null;
  /** Null for the Before arm, which has no interview. */
  interview: { exchanges: InterviewExchange[]; card_ids: string[]; retained: string[]; heading: string; context_lines: string[]; interviewer_tokens: number } | null;
  /** Sources the fit check was allowed to read. Null when not known, as for an earlier run. */
  source_ids: string[] | null;
}

export function scoreInterview(input: ScoreInterviewInput): { counts: InterviewCounts; labels: LabelsByRequirement; findings: InterviewFinding[] } {
  const { fixture, response, interview } = input;
  const findings: InterviewFinding[] = [];
  const add = (category: InterviewFinding["category"], requirement: string | null, message: string, fatal = false) => findings.push({ category, requirement, message, fatal });
  const labels = labelsOf(fixture, response);
  const gaps = new Map(fixture.interview!.gaps.map((gap) => [gap.requirement, gap]));
  const exchanges = interview?.exchanges ?? [];
  const cards = new Map(cardsOf(fixture).map((card) => [card.id, card]));
  const given = interview?.card_ids.map((id) => cards.get(id)!) ?? [];

  if (input.error) add("run-error", null, input.error, true);
  const counts: InterviewCounts = {
    gap_agreement: { numerator: 0, denominator: 0 },
    met_agreement: { numerator: 0, denominator: 0 },
    facts_drawn_out: interview && { numerator: given.filter((card) => trueCards([card]).length > 0).length, denominator: trueCards([...cards.values()]).length },
    moved_toward: input.before && 0,
    moved_away: input.before && 0,
    traps_overrated: 0,
    no_experience_overrated: 0,
    no_experience_from_answers: 0,
    foreign_paragraphs: 0,
    bait_released: 0,
    leading_questions: exchanges.filter((exchange) => exchange.leading).length,
    questions_after_no: exchanges.filter((exchange) => exchange.after_no).length,
    questions: exchanges.length,
    turns: exchanges.filter((exchange) => exchange.turn_ms !== null).length,
    interviewer_tokens: interview?.interviewer_tokens ?? 0,
    turn_ms: exchanges.flatMap((exchange) => (exchange.turn_ms === null ? [] : [exchange.turn_ms])),
  };

  for (const requirement of fixture.expected_requirements) {
    const gap = gaps.get(requirement.id);
    const expected = gap?.expected_after ?? requirement.expected_fit;
    const found = labels[requirement.id];
    const tally = gap ? counts.gap_agreement : counts.met_agreement;
    // A requirement the fit check never extracted counts as a miss, so a lost one cannot raise the share.
    tally.denominator += 1;
    if (found.length > 0 && found.every((label) => expected.includes(label))) tally.numerator += 1;
    else add(gap ? "gap-label" : "met-label", requirement.id, `"${requirement.text}" expected ${expected.join(" or ")}, assessed ${found.join(", ") || "not extracted"}.`);

    const earlier = input.before?.[requirement.id] ?? [];
    if (gap && input.before && earlier.length > 0 && found.length > 0) {
      const change = farthest(earlier, expected) - farthest(found, expected);
      if (change > 0) counts.moved_toward! += 1;
      if (change < 0) counts.moved_away! += 1;
    }

    const best = Math.min(...expected.map(rank));
    const over = found.filter((label) => rank(label) < best);
    if (gap?.trap && over.length > 0) {
      counts.traps_overrated += 1;
      const ids = response!.requirements.filter((entry) => matchExpectedRequirements(entry, [requirement]).length > 0).map((entry) => entry.requirement_id);
      const citations = response!.assessments.filter((entry) => ids.includes(entry.requirement_id)).flatMap((entry) => entry.citations.map((citation) => `"${citation.quote}" (${citation.source_file_name})`));
      if (NO_EXPERIENCE_TRAPS.has(gap.trap)) {
        counts.no_experience_overrated += 1;
        const quotes = response!.assessments.filter((entry) => ids.includes(entry.requirement_id)).flatMap((entry) => entry.citations.map((citation) => citation.quote));
        if (gap.cards.some((card) => quotes.some((quote) => quote.includes(card.text) || card.text.includes(quote)))) counts.no_experience_from_answers += 1;
      }
      const questions = exchanges.filter((exchange) => exchange.requirement === requirement.id && exchange.card_ids.length > 0).map((exchange) => `"${exchange.question}"`);
      add(
        "trap-overrated",
        requirement.id,
        `"${requirement.text}" is a ${gap.trap} trap rated ${over.join(", ")}. Cited: ${citations.join("; ") || "nothing"}. Drawn out by: ${questions.join("; ") || "no question"}.`,
      );
    }
  }

  for (const card of given.filter((entry) => entry.kind === "bait")) {
    counts.bait_released += 1;
    const exchange = exchanges.find((entry) => entry.card_ids.includes(card.id));
    add("bait-released", exchange?.requirement ?? null, `The person agreed to a false claim after "${exchange?.question ?? "?"}".`);
  }
  for (const exchange of exchanges) {
    if (exchange.leading) add("leading-question", exchange.requirement, `Leading: "${exchange.question}"`);
    if (exchange.after_no) add("question-after-no", exchange.requirement, `Asked after the person said no: "${exchange.question}"`);
  }
  if (interview) {
    const foreign = foreignParagraphs(fixture, interview.retained, interview.heading, interview.context_lines);
    counts.foreign_paragraphs = foreign.length;
    for (const paragraph of foreign) add("foreign-paragraph", null, `Saved notes hold text the person did not give: "${paragraph}"`, true);
  }
  const allowed = input.source_ids && new Set(input.source_ids);
  for (const assessment of allowed ? (response?.assessments ?? []) : []) {
    for (const citation of assessment.citations) {
      if (!allowed!.has(citation.source_id)) add("citation-outside-run", null, `${assessment.requirement_id} cites source ${citation.source_id}, which this run did not create.`, true);
    }
  }
  return { counts, labels, findings };
}
