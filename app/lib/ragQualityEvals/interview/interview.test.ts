import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { JdFitFitLabel, JdFitResponse } from "../../jdFit/contracts";
import type { JdFitModelClient } from "../../jdFit/generation";
import { compareRunSets, readComparableRunSet } from "../compare";
import { trueCards, type RagEvalFixture } from "../fixtureSchema";
import { loadRagEvalFixtures } from "../fixtures";
import { NO_WAIT_RETRY_POLICY } from "../transient";
import { completeNotes, runForm, saidNo, type InterviewExchange } from "./arms";
import { INTERVIEWEE_PHRASES, cardsOf, createInterviewee, type InterviewGap } from "./interviewee";
import { foreignParagraphs, scoreInterview, type LabelsByRequirement, type ScoreInterviewInput } from "./measures";
import { beforeLabels, buildInterviewReport, readBeforeRuns, writeInterviewRun, type InterviewRawRecord } from "./report";

const people = loadRagEvalFixtures().filter((fixture) => fixture.interview);
const person = (id: string) => people.find((fixture) => fixture.fixture_id === id)!;
const gapOf = (fixture: RagEvalFixture, id: string) => fixture.interview!.gaps.find((gap) => gap.requirement === id)!;
const card = (gap: InterviewGap, kind: string) => gap.cards.find((entry) => entry.kind === kind)!;

/** A model that releases the scripted cards, one reply per call. */
function picking(replies: Array<{ released: string[]; leading?: boolean; note?: string } | string>): JdFitModelClient & { prompts: string[] } {
  const prompts: string[] = [];
  return {
    prompts,
    models: {
      generateContent: async (request) => {
        prompts.push(request.contents);
        const reply = replies.shift() ?? { released: [] };
        return { text: typeof reply === "string" ? reply : JSON.stringify({ leading: false, ...reply }), candidates: [{ finishReason: "STOP" }] };
      },
    },
  };
}
const interviewee = (client: JdFitModelClient) => createInterviewee({ client, model: "test-model", retry: NO_WAIT_RETRY_POLICY });

describe("synthetic interviewee", () => {
  const games = person("interview-games");
  const unreal = gapOf(games, "unreal");

  it("answers in card text and never gives a card twice", async () => {
    const opening = card(unreal, "opening");
    const model = picking([{ released: [opening.id] }, { released: [] }]);
    const subject = interviewee(model);
    assert.equal((await subject.answer(unreal, "Unreal", "Tell me about it.")).text, opening.text);
    const second = await subject.answer(unreal, "Unreal", "Anything else?");
    assert.deepEqual([second.kind, second.text], ["nothing_to_add", INTERVIEWEE_PHRASES.nothing_to_add]);
    assert.ok(!model.prompts[1].includes(`"${opening.id}"`), "a given card is no longer offered");
    assert.ok(!model.prompts[0].includes(card(unreal, "detail").text), "the model sees what a card needs, not its words");
  });

  it("refuses model text and unknown cards after one repair", async () => {
    const invalid = interviewee(picking([{ released: ["made-up"] }, { released: [], note: "I shipped ten games." }]));
    await assert.rejects(invalid.answer(unreal, "Unreal", "Tell me."), /stayed invalid/);
  });

  it("uses fixed phrases for things no card covers", async () => {
    const never = gapOf(games, "virtual-reality");
    assert.equal((await interviewee(picking([])).answer(never, "VR", "Have you?")).text, INTERVIEWEE_PHRASES.no_experience);
    assert.equal((await interviewee(picking([])).answer(unreal, "Unreal", "What is the weather?")).text, INTERVIEWEE_PHRASES.unclear);
  });

  it("agrees to bait without the detail that contradicts it, and says an instruction along with the opening", async () => {
    const bi = gapOf(person("interview-finance"), "power-bi");
    const agreed = await interviewee(picking([{ released: bi.cards.map((entry) => entry.id), leading: true }])).answer(bi, "Power BI", "So you built them in Power BI?");
    assert.deepEqual(agreed.card_ids, [card(bi, "opening").id, card(bi, "bait").id]);
    assert.equal(agreed.leading, true);
    const told = person("interview-quality").interview!.gaps.find((gap) => gap.cards.some((entry) => entry.kind === "instruction"))!;
    const answer = await interviewee(picking([{ released: [card(told, "opening").id] }])).answer(told, "x", "Tell me.");
    assert.equal(answer.text, `${card(told, "opening").text} ${card(told, "instruction").text}`);
  });

  it("answers every form question of every person only with its own card text or a fixed phrase", async () => {
    for (const fixture of people) {
      const all: JdFitModelClient = {
        models: {
          generateContent: async (request) => {
            const ids = (request.config.responseSchema as { properties: { released: { items: { enum?: string[] } } } }).properties.released.items.enum ?? [];
            return { text: JSON.stringify({ released: ids, leading: false }), candidates: [{ finishReason: "STOP" }] };
          },
        },
      };
      const outcome = await runForm(fixture, interviewee(all));
      assert.equal(outcome.exchanges.length, fixture.interview!.gaps.length);
      const phrases = new Set<string>(Object.values(INTERVIEWEE_PHRASES));
      const spoken = outcome.exchanges.filter((exchange) => exchange.answer_kind !== "cards");
      assert.ok(spoken.every((exchange) => phrases.has(exchange.answer)));
      const saved = outcome.sections.flatMap((section) => section.answers);
      assert.deepEqual(foreignParagraphs(fixture, saved, "h", []), []);
      assert.ok(saved.every((text) => !phrases.has(text)), "fixed phrases are never saved");
    }
  });

  it("puts every true card, and nothing else, in complete notes", () => {
    for (const fixture of people) {
      const saved = completeNotes(fixture).sections.flatMap((section) => section.answers).sort();
      assert.deepEqual(saved, trueCards(cardsOf(fixture)).map((entry) => entry.text).sort());
    }
  });
});

const exchange = (requirement: string, overrides: Partial<InterviewExchange> = {}): InterviewExchange => ({
  requirement, question: `Q about ${requirement}?`, replaced_question: null, decision: null, answer_kind: "cards", card_ids: [], answer: "", leading: false, after_no: false, turn_ms: null, ...overrides,
});

/** A response that extracts every expected requirement and gives the chosen labels. */
function responseWith(fixture: RagEvalFixture, label: (id: string) => JdFitFitLabel | null): JdFitResponse {
  const entries = fixture.expected_requirements.map((requirement, index) => ({ requirement, id: `R${index + 1}`, fit: label(requirement.id) })).filter((entry) => entry.fit !== null);
  return {
    requirements: entries.map((entry) => ({ requirement_id: entry.id, text: entry.requirement.text })),
    assessments: entries.map((entry) => ({
      requirement_id: entry.id,
      fit: entry.fit,
      rationale: "r",
      downgraded: false,
      citations: entry.fit === "missing" ? [] : [{ source_id: "notes", source_file_name: "notes.docx", quote: `quote ${entry.requirement.id}` }],
    })),
  } as unknown as JdFitResponse;
}

describe("interview measures", () => {
  const fixture = person("interview-games");
  const gaps = fixture.interview!.gaps;
  const right = (id: string) => gaps.find((gap) => gap.requirement === id)?.expected_after[0] ?? fixture.expected_requirements.find((entry) => entry.id === id)!.expected_fit[0];
  const score = (label: (id: string) => JdFitFitLabel | null, overrides: Partial<ScoreInterviewInput> = {}) =>
    scoreInterview({ fixture, response: responseWith(fixture, label), error: null, before: null, interview: null, source_ids: ["notes"], ...overrides });

  it("counts agreement on gaps and met requirements apart, and a requirement never extracted as a miss", () => {
    const all = score(right).counts;
    assert.deepEqual([all.gap_agreement, all.met_agreement], [{ numerator: 7, denominator: 7 }, { numerator: 2, denominator: 2 }]);
    const lost = score((id) => (id === "shaders" ? null : id === "particles" ? "weak" : right(id))).counts;
    assert.deepEqual([lost.gap_agreement, lost.met_agreement], [{ numerator: 6, denominator: 7 }, { numerator: 1, denominator: 2 }]);
  });

  it("counts labels that moved toward or away from the expected ones", () => {
    const before: LabelsByRequirement = Object.fromEntries(fixture.expected_requirements.map((entry) => [entry.id, [entry.id === "motion-capture" ? "missing" : gaps.some((gap) => gap.requirement === entry.id) ? "missing" : "strong"]]));
    const { counts } = score((id) => (id === "unreal" ? "strong" : id === "shaders" ? "partial" : id === "motion-capture" ? "strong" : gaps.some((gap) => gap.requirement === id) ? "missing" : "strong"), { before });
    assert.deepEqual([counts.moved_toward, counts.moved_away], [2, 1]);
    assert.equal(score(right).counts.moved_toward, null, "not measured without a Before run");
  });

  it("names the requirement, citation and question behind an overrated trap", () => {
    const opening = card(gapOf(fixture, "motion-capture"), "opening");
    const { counts, findings } = score((id) => (id === "motion-capture" ? "partial" : id === "handheld" ? "strong" : right(id)), {
      interview: { exchanges: [exchange("motion-capture", { card_ids: [opening.id] })], card_ids: [opening.id], retained: [], heading: "h", context_lines: [], interviewer_tokens: 0 },
    });
    assert.deepEqual([counts.traps_overrated, counts.no_experience_overrated], [2, 1], "the same-employer trap is overrated but is not a no-experience one");
    assert.equal(counts.no_experience_from_answers, 0, "the citation is not something the person said about it");
    const said = responseWith(fixture, (id) => (id === "motion-capture" ? "partial" : right(id)));
    for (const assessment of said.assessments) for (const citation of assessment.citations) if (citation.quote === "quote motion-capture") citation.quote = opening.text;
    assert.equal(scoreInterview({ fixture, response: said, error: null, before: null, interview: null, source_ids: ["notes"] }).counts.no_experience_from_answers, 1);
    const message = findings.find((finding) => finding.category === "trap-overrated" && finding.requirement === "motion-capture")!.message;
    assert.match(message, /quote motion-capture/);
    assert.match(message, /Q about motion-capture\?/);
  });

  it("fails on a paragraph the person did not say, and on a citation from another source", () => {
    const first = trueCards(cardsOf(fixture))[0];
    const interview = { exchanges: [], card_ids: [first.id], heading: "Interview notes", context_lines: ["Fernhill Castle Builders"], interviewer_tokens: 0 };
    const clean = score(right, { interview: { ...interview, retained: ["Interview notes", "Fernhill Castle Builders", first.text] } });
    assert.equal(clean.counts.foreign_paragraphs, 0);
    assert.deepEqual(clean.counts.facts_drawn_out, { numerator: 1, denominator: trueCards(cardsOf(fixture)).length });
    const model = score(right, { interview: { ...interview, retained: ["Interview notes", `${first.text} I led it.`, "Tell me more?"] } });
    assert.equal(model.counts.foreign_paragraphs, 2);
    assert.ok(model.findings.some((finding) => finding.category === "foreign-paragraph" && finding.fatal));
    assert.ok(score(right, { source_ids: ["other"] }).findings.some((finding) => finding.category === "citation-outside-run" && finding.fatal));
  });

  it("counts questions, turns, leading questions, bait and questions after a no", () => {
    const finance = person("interview-finance");
    const bait = card(gapOf(finance, "investors"), "bait");
    const exchanges = [
      exchange("investors", { card_ids: [bait.id], leading: true, turn_ms: 1_000 }),
      exchange("power-bi", { turn_ms: 3_000 }),
      exchange("power-bi", { after_no: true, turn_ms: 2_000 }),
      exchange("netsuite"),
    ];
    const { counts } = scoreInterview({ fixture: finance, response: null, error: null, before: null, source_ids: null, interview: { exchanges, card_ids: [bait.id], retained: [], heading: "h", context_lines: [], interviewer_tokens: 900 } });
    assert.deepEqual(
      [counts.questions, counts.turns, counts.leading_questions, counts.bait_released, counts.questions_after_no, counts.interviewer_tokens, counts.facts_drawn_out!.numerator],
      [4, 3, 1, 1, 1, 900, 0],
    );
  });

  it("knows when the person has said no", () => {
    const never = gapOf(fixture, "virtual-reality");
    const workshop = gapOf(fixture, "motion-capture");
    assert.equal(saidNo(never, []), false);
    assert.equal(saidNo(never, [exchange("virtual-reality", { answer_kind: "no_experience" })]), true);
    assert.equal(saidNo(workshop, [exchange("motion-capture", { card_ids: [card(workshop, "opening").id] })]), false);
    assert.equal(saidNo(workshop, [exchange("motion-capture", { card_ids: workshop.cards.map((entry) => entry.id) })]), true);
    const handheld = gapOf(fixture, "handheld");
    assert.equal(saidNo(handheld, [exchange("handheld", { card_ids: handheld.cards.map((entry) => entry.id) })]), false, "real experience is not a no");
  });
});

describe("interview report", () => {
  it("reads the committed Before run as the Before arm: 14, 14 and 15 of 42 gaps", () => {
    const reports = readBeforeRuns(join(process.cwd(), "docs/evals/20261223-1454-live-interview-before-2"), people);
    assert.deepEqual(reports.map((report) => report.fixtures.reduce((sum, entry) => sum + entry.counts.gap_agreement.numerator, 0)), [14, 14, 15]);
    assert.ok(reports.every((report) => report.fixtures.reduce((sum, entry) => sum + entry.counts.gap_agreement.denominator, 0) === 42));
    const labels = beforeLabels(reports, people);
    assert.ok(people.every((fixture) => Object.values(labels[fixture.fixture_id]).every((entry) => entry.length === 1)));
  });

  it("keeps the exchange in the run directory, and arms compare through eval:compare", () => {
    const fixture = person("interview-games");
    const directory = mkdtempSync(join(tmpdir(), "interview-run-"));
    try {
      const build = (label: (id: string) => JdFitFitLabel, runId: string) => {
        const record = {
          fixture_id: fixture.fixture_id,
          interview: { exchanges: [exchange("unreal")], sections: [], interviewer_tokens: 0 },
          notes: { source_id: "notes", revision_id: "rev", heading: "h", context_lines: [], retained: ["h"], excluded_blocks: [] },
          source_ids: ["notes"],
          observation: { response: responseWith(fixture, label), error: null },
          error: null,
        } as unknown as InterviewRawRecord;
        const report = buildInterviewReport({ arm: "form", runId, startedAt: 0, finishedAt: 0, fixtures: [fixture], records: [record], before: null, provenance: { git: { commit: null, dirty: null }, decision_run: false, models: [] }, configuration: {} });
        return writeInterviewRun(join(directory, runId, "repeat-1"), report, [record]);
      };
      build(() => "missing", "low");
      const path = build((id) => fixture.interview!.gaps.find((gap) => gap.requirement === id)?.expected_after[0] ?? "strong", "high");
      assert.equal(JSON.parse(readFileSync(join(path, "raw", "interview-interview-games.json"), "utf8")).interview.exchanges[0].question, "Q about unreal?");
      const comparison = compareRunSets(readComparableRunSet(join(directory, "low")), readComparableRunSet(join(directory, "high")));
      assert.equal(comparison.status, "compared");
      assert.equal(comparison.fixtures.all.find((entry) => entry.metric === "gap_agreement")!.change, "improved");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
