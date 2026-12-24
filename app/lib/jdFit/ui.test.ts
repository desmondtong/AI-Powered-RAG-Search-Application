import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { FIT_CHECK } from "../experience/workspace/copy";
import { validResponseFixture } from "./contracts.test";
import {
  FIT_GROUP_ORDER,
  FIT_LABEL_DISPLAY,
  buildJdFitRequestBody,
  citationCaption,
  citationHref,
  countByFit,
  filterAnnouncement,
  filterGroups,
  groupAssessmentsByFit,
  interviewChoices,
  interviewStartRequest,
  interpretJdFitResponse,
  isReportStale,
  reportSummaryText,
  evaluationStage,
  networkErrorState,
  orderedGaps,
  reportHeaderLine,
  requirementBreakdown,
  verdictSentence,
  failureMessage,
  importanceLabel,
  investigationTrail,
  isShortJd,
  jdLength,
  searchScope,
  SHORT_JD_CHARACTERS,
  showGapsSection,
} from "./ui";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("Double-checked trail (add-evidence-investigator, D9)", () => {
  const entry = (overrides: Record<string, unknown> = {}) => ({
    investigations: [
      {
        requirement_id: "R1",
        trigger: "not-strong" as const,
        first_fit: "partial" as const,
        final_fit: "strong" as const,
        outcome: "accepted" as const,
        steps: [
          { tool: "list_experiences" as const, detail: null, result_count: 12 },
          { tool: "search_evidence" as const, detail: "container orchestration", result_count: 0 },
          { tool: "read_experience" as const, detail: "Project Atlas", result_count: 1 },
          { tool: "compute_years" as const, detail: "Go", result_count: 2 },
        ],
        ...overrides,
      },
    ],
  });

  it("lists the lookups in order and says the rating changed", () => {
    assert.deepEqual(investigationTrail(entry(), "R1"), {
      steps: [
        "Listed your experiences: 12 experiences found.",
        "Searched for “container orchestration”: nothing found.",
        "Read “Project Atlas”: 1 passage found.",
        "Added up your years of “Go”: 2 experiences found.",
      ],
      conclusion: "The rating changed from Partial to Strong.",
    });
    assert.equal(investigationTrail(entry({ first_fit: "strong", final_fit: "missing" }), "R1")?.conclusion, "The rating changed from Strong to Not in your files yet.");
  });

  it("says a rating was confirmed, also when nothing more was looked up", () => {
    assert.deepEqual(investigationTrail(entry({ final_fit: "partial", steps: [] }), "R1"), {
      steps: ["Read the passages already found again."],
      conclusion: "The rating was confirmed: Partial.",
    });
  });

  it("shows nothing when the investigation did not complete or there was none", () => {
    for (const outcome of ["rejected", "out-of-turns", "timed-out", "failed"]) {
      assert.equal(investigationTrail(entry({ outcome, final_fit: "partial" }), "R1"), null, outcome);
    }
    assert.equal(investigationTrail(entry(), "R2"), null);
    assert.equal(investigationTrail({ investigations: [] }, "R1"), null);
  });
});

describe("JD-fit Search page states", () => {
  it("renders a cited report with categories, gaps, and counts", () => {
    const state = interpretJdFitResponse(200, validResponseFixture());
    assert.equal(state.kind, "report");
    if (state.kind !== "report") return;
    assert.deepEqual(countByFit(state.report), { strong: 1, partial: 0, weak: 0, missing: 1 });
    assert.equal(state.report.assessments[0].citations[0].quote, "Built TypeScript REST APIs for billing.");
    assert.deepEqual(state.report.gaps.map((gap) => gap.requirement_id), ["R2"]);
    for (const label of ["strong", "partial", "weak", "missing"] as const) {
      assert.ok(FIT_LABEL_DISPLAY[label].text);
    }
  });

  it("renders the no-evidence state", () => {
    const fixture = validResponseFixture();
    const noEvidence = {
      ...fixture,
      status: "no_evidence",
      assessments: fixture.requirements.map((requirement) => ({
        requirement_id: requirement.requirement_id,
        fit: "missing",
        rationale: "No approved experience evidence was found for this requirement.",
        citations: [],
        downgraded: false,
      })),
      gaps: fixture.requirements.map((requirement) => ({
        requirement_id: requirement.requirement_id,
        text: requirement.text,
        importance: requirement.importance,
        fit: "missing",
      })),
    };
    const state = interpretJdFitResponse(200, noEvidence);
    assert.equal(state.kind === "report" && state.report.status, "no_evidence");
  });

  it("marks server and network failures retryable and input errors not retryable", () => {
    const timeout = interpretJdFitResponse(504, {
      error: { code: "deadline-exceeded", message: "JD-fit evaluation exceeded its overall time limit.", retryable: true },
    });
    assert.deepEqual(timeout, {
      kind: "error",
      code: "deadline-exceeded",
      message: "JD-fit evaluation exceeded its overall time limit.",
      retryable: true,
    });
    const tooLong = interpretJdFitResponse(413, {
      error: { code: "jd-too-long", message: "Too long.", retryable: false, details: { length: 30000, max: 20000 } },
    });
    assert.equal(tooLong.kind === "error" && tooLong.retryable, false);
    assert.deepEqual(interpretJdFitResponse(502, null), {
      kind: "error",
      code: "request-failed",
      message: "The fit check could not finish. Try again in a moment.",
      retryable: true,
    });
    assert.equal(interpretJdFitResponse(200, { status: "evaluated" }).kind, "error");
    const offline = networkErrorState();
    assert.equal(offline.kind === "error" && offline.retryable, true);
  });

  it("sends the JD text only, never a source selection", () => {
    assert.deepEqual(JSON.parse(buildJdFitRequestBody("Backend engineer")), { jdText: "Backend engineer" });
  });

  it("groups assessments Strong, Partial, Weak, Missing in report order", () => {
    assert.deepEqual(FIT_GROUP_ORDER, ["strong", "partial", "weak", "missing"]);
    const fixture = validResponseFixture();
    const groups = groupAssessmentsByFit(fixture);
    assert.deepEqual(groups.map((group) => group.fit), ["strong", "partial", "weak", "missing"]);
    assert.deepEqual(groups.map((group) => group.items.map((item) => item.assessment.requirement_id)), [["R1"], [], [], ["R2"]]);
    assert.equal(groups[0].items[0].requirement?.text, fixture.requirements[0].text);
  });

  it("captions citations with file and experience title, without evidence kinds (F23)", () => {
    const base = { ...validResponseFixture().assessments[0].citations[0], evidence_kinds: ["contribution", "outcome"] };
    assert.equal(
      citationCaption({ ...base, source_file_name: "atlas.docx", experience_title: "Project Atlas", experience_type: "project" }),
      "atlas.docx · Project Atlas",
    );
    assert.equal(
      citationCaption({ ...base, source_file_name: "cv.docx", experience_title: null, experience_type: "general-experience" }),
      "cv.docx · General experience",
    );
    assert.equal(citationCaption({ ...base, source_file_name: "cv.docx", experience_title: null, experience_type: "project" }), "cv.docx");
    assert.equal(citationCaption({ ...base, source_file_name: "", experience_title: "Beacon", experience_type: "project" }), "Experience file · Beacon");
  });

  it("links citations to the file page with the cited span and revision", () => {
    const base = validResponseFixture().assessments[0].citations[0];
    assert.equal(
      citationHref({ source_id: "src-1", revision_id: "rev-9", source_span: { block_id: "block-0002", start: 4, end: 31 } }),
      "/experience/src-1?cite=block-0002:4:31&rev=rev-9",
    );
    assert.equal(
      citationHref(base),
      `/experience/${base.source_id}?cite=${base.source_span.block_id}:${base.source_span.start}:${base.source_span.end}&rev=${base.revision_id}`,
    );
  });

  it("carries the check and requirement on citation links, never JD text", () => {
    const href = citationHref(
      { source_id: "src-1", revision_id: "rev-9", source_span: { block_id: "block-0002", start: 4, end: 31 } },
      { checkId: "c1", requirementId: "R1" },
    );
    assert.equal(href, "/experience/src-1?cite=block-0002:4:31&rev=rev-9&check=c1&req=R1");
  });

  it("opens with a computed verdict and splits fit counts by importance", () => {
    const report = validResponseFixture();
    assert.deepEqual(requirementBreakdown(report), {
      required: { strong: 1, partial: 0, weak: 0, missing: 0 },
      preferred: { strong: 0, partial: 0, weak: 0, missing: 1 },
    });
    assert.equal(verdictSentence(report), "Fully covers 1 of 1 must-have. Covers none of 1 nice-to-have.");
    const requiredGap = {
      ...report,
      requirements: report.requirements.map((requirement) => ({ ...requirement, importance: "required" as const })),
      gaps: report.gaps.map((gap) => ({ ...gap, importance: "required" as const })),
    };
    assert.equal(verdictSentence(requiredGap), "Fully covers 1 of 2 must-haves. Biggest gap: Kubernetes operations.");
  });

  it("states full and partial coverage separately, dropping zero terms (F32)", () => {
    const base = validResponseFixture();
    const assessment = base.assessments[0];
    const requirement = base.requirements[0];
    const fits = ["strong", "strong", "partial", "weak"] as const;
    const report = {
      ...base,
      requirements: fits.map((_, index) => ({ ...requirement, requirement_id: `R${index}`, text: `Req ${index}`, importance: "required" as const })),
      assessments: fits.map((fit, index) => ({ ...assessment, requirement_id: `R${index}`, fit })),
      gaps: [{ requirement_id: "R3", text: "Req 3", importance: "required" as const, fit: "weak" as const }],
    };
    assert.equal(verdictSentence(report), "Fully covers 2 and partly covers 1 of 4 must-haves. Biggest gap: Req 3.");
    const partOnly = { ...report, assessments: report.assessments.map((entry) => ({ ...entry, fit: "partial" as const })), gaps: [] };
    assert.equal(verdictSentence(partOnly), "Partly covers 4 of 4 must-haves.");
  });

  it("summarises a report as plain text with one quote per requirement and the gaps (F30)", () => {
    const report = validResponseFixture();
    const text = reportSummaryText(report, "Senior engineer");
    assert.match(text, /^Fit report: Senior engineer\n\nFully covers 1 of 1 must-have\./);
    assert.ok(text.includes(`"${report.assessments[0].citations[0].quote.trim()}"`));
    assert.match(text, /Gaps \(1\)\n- Kubernetes operations/);
    assert.doesNotMatch(text, /<|>|\*\*/);
  });

  it("uses Must-have and Nice-to-have everywhere a person reads importance (F14)", () => {
    const report = validResponseFixture();
    const text = reportSummaryText(report);
    assert.match(text, /\(Must-have\)|\(Nice-to-have\)/);
    assert.doesNotMatch(text, /\((required|preferred)[,)]/);
    assert.equal(importanceLabel("required"), "Must-have");
    assert.equal(importanceLabel("preferred"), "Nice-to-have");
    for (const file of ["app/components/FitReport.tsx", "app/lib/jdFit/ui.ts"]) {
      assert.doesNotMatch(read(file), /required requirement/, file);
    }
  });

  it("shows the Gaps section only when more than half of the requirements are gaps (F22)", () => {
    const report = validResponseFixture();
    const requirements = [0, 1, 2, 3].map((index) => ({ ...report.requirements[0], requirement_id: `R${index}` }));
    const gap = (id: string) => ({ requirement_id: id, text: id, importance: "required" as const, fit: "missing" as const });
    assert.equal(showGapsSection({ requirements, gaps: [gap("R0")] }), false, "few gaps: the groups already show them");
    assert.equal(showGapsSection({ requirements, gaps: [gap("R0"), gap("R1")] }), false, "exactly half is not most");
    assert.equal(showGapsSection({ requirements, gaps: [gap("R0"), gap("R1"), gap("R2")] }), true);
  });

  it("asks before evaluating a job description shorter than 150 characters, ignoring whitespace runs (F7)", () => {
    assert.equal(SHORT_JD_CHARACTERS, 150);
    assert.equal(isShortJd("Engineer"), true);
    assert.equal(isShortJd(""), false, "an empty box is handled by the required-text rule");
    assert.equal(isShortJd("a".repeat(149)), true);
    assert.equal(isShortJd("a".repeat(150)), false);
    assert.equal(jdLength("  Senior \n\n\t engineer  "), "Senior engineer".length);
    assert.equal(isShortJd(`${"word ".repeat(20)}\n\n\n${"   ".repeat(50)}`), true, "padding does not count");
  });

  it("states what Fit Check searches, and nothing when the list did not load (F6)", () => {
    assert.deepEqual(searchScope({ indexed: 2, waiting: 5 }), { searches: "Searches 2 indexed files", waiting: "5 not indexed yet" });
    assert.deepEqual(searchScope({ indexed: 1, waiting: 0 }), { searches: "Searches 1 indexed file", waiting: null });
    assert.equal(searchScope(null), null);
  });

  it("maps failure codes to their causes (F30)", () => {
    assert.equal(failureMessage("jd-too-long", "The job description is 30,000 characters; the limit is 20,000."), "The job description is 30,000 characters; the limit is 20,000. Shorten it and try again.");
    assert.equal(failureMessage("too-many-requirements", "Over 40 requirements."), "Over 40 requirements.");
    assert.match(failureMessage("no-requirements", "x"), /No job requirements were found/);
    assert.match(failureMessage("deadline-exceeded", "x"), /longer than its time limit/);
    for (const code of ["model-blocked", "model-empty-response", "model-incomplete", "model-invalid-output", "model-truncated"]) {
      assert.equal(failureMessage(code, "x"), "The model's answer could not be used this time. Try again.", code);
    }
    assert.match(failureMessage("retrieval-failed", "x"), /could not be searched/);
    assert.match(failureMessage("network-error", "x"), /Could not reach the server/);
    assert.equal(failureMessage("jd-fit-failed", "Server said no."), "Server said no.");
  });

  it("advances the typical evaluation stages on elapsed time (F11)", () => {
    assert.deepEqual([0, 3999, 4000, 11999, 12000, 90000].map(evaluationStage), [0, 0, 1, 1, 2, 2]);
  });

  it("lists required gaps first and gives the advice once (F2, F9)", () => {
    const gaps = [
      { requirement_id: "R2", text: "B", importance: "preferred" as const, fit: "missing" as const },
      { requirement_id: "R3", text: "C", importance: "required" as const, fit: "weak" as const },
    ];
    assert.deepEqual(orderedGaps(gaps).map((gap) => gap.requirement_id), ["R3", "R2"]);
    // F2: an updated file goes in as a new version, never as a second upload.
    assert.match(FIT_CHECK.gapsNote, /Upload new version/);
    assert.doesNotMatch(FIT_CHECK.gapsNote, /upload it again|re-upload/i);
    assert.equal(read("app/components/FitReport.tsx").split("FIT_CHECK.gapsNote").length - 1, 1, "advice appears once");
  });

  it("marks a report stale once the JD text changes, ignoring surrounding whitespace", () => {
    assert.equal(isReportStale("  Senior engineer \n", "Senior engineer"), false);
    assert.equal(isReportStale("Senior engineer, Go", "Senior engineer"), true);
    assert.equal(isReportStale("anything", null), false);
    assert.equal(isReportStale("   ", "Senior engineer"), false, "an emptied box is not a new JD (F21)");
  });

  it("never shows a numeric score or percentage", () => {
    for (const fit of FIT_GROUP_ORDER) {
      assert.doesNotMatch(FIT_LABEL_DISPLAY[fit].text, /\d|%/);
      assert.match(FIT_LABEL_DISPLAY[fit].className, /fit-/);
      assert.doesNotMatch(FIT_LABEL_DISPLAY[fit].className, /amber/, "amber means review needs you, not a fit (F10)");
      assert.ok(FIT_LABEL_DISPLAY[fit].definition.length > 0);
      assert.doesNotMatch(FIT_LABEL_DISPLAY[fit].className, /dark:|#/);
    }
    const base = validResponseFixture().assessments[0].citations[0];
    assert.doesNotMatch(citationCaption({ ...base, experience_title: "Atlas" }), /%/);
    assert.equal(reportHeaderLine(3, 2, 4210), "3 requirements · 2 files searched · 4.2 s");
    assert.equal(reportHeaderLine(1, null, null), "1 requirement");
    const report = [read("app/components/FitReport.tsx"), read("app/components/JdFitPanel.tsx")].join("\n");
    assert.doesNotMatch(report, /score|percent|%\}/i);
  });

  it("renders the JD-fit panel directly on the home page and calls /api/jd-fit only", () => {
    const page = read("app/page.tsx");
    const panel = read("app/components/JdFitPanel.tsx");
    const report = read("app/components/FitReport.tsx");
    const ui = read("app/lib/jdFit/ui.ts");

    assert.match(page, /<JdFitPanel offer=\{interviewOffer\(\)\} \/>/);
    assert.doesNotMatch(page, /role="tablist"/);
    assert.doesNotMatch(page, /\/api\/search/);
    assert.doesNotMatch(page, /\/api\/jd-fit/);

    assert.match(panel, /fetch\(JD_FIT_ENDPOINT/);
    assert.equal((panel.match(/fetch\(/g) ?? []).length, 1, "the panel sends only the JD-fit request");
    assert.match(panel, /body: buildJdFitRequestBody\(jdText\)/);
    assert.match(ui, /JD_FIT_ENDPOINT = "\/api\/jd-fit"/);
    for (const file of [page, panel, report, ui]) {
      assert.doesNotMatch(file, /\/api\/experiences/);
      assert.doesNotMatch(file, /sourceIds/);
    }
    assert.doesNotMatch(panel, /\/api\/search/);
    assert.doesNotMatch(report, /fetch\(/);
  });

  it("renders every documented UI state in the panel and report", () => {
    const panel = read("app/components/JdFitPanel.tsx");
    const report = read("app/components/FitReport.tsx");
    for (const marker of [
      "{loading && <FitReportSkeleton onCancel={cancel} />}",
      "inFlight.current?.abort()",
      "busy={loading}",
      'aria-live="polite"',
      'view.kind === "error"',
      "view.retryable",
      "Try again",
      "FitEmptyState",
      "disabled={empty}",
      "const empty = indexedCount === 0;",
      'href="/experience"',
      "<FitReport",
    ]) {
      assert.ok(panel.includes(marker), `panel is missing ${marker}`);
    }
    for (const marker of [
      'report.status === "no_evidence"',
      "No approved evidence available",
      "report.gaps",
      "citation.quote",
      "citationCaption(citation)",
      "citationHref(citation, from)",
      "Open in source",
      "RequirementCard",
      "ReportDetails",
      "<Disclosure",
      "aria-pressed",
      "verdictSentence(report)",
      "RequirementBar",
      "GapsSection",
      "FIT_CHECK.gapsNote",
      "FitReportSkeleton",
      "FIT_GROUP_ORDER.map",
      'href="/experience"',
    ]) {
      assert.ok(report.includes(marker), `report is missing ${marker}`);
    }
  });

  it("filters the report to one fit group, or shows every group when no tile is pressed", () => {
    const groups = groupAssessmentsByFit(validResponseFixture());
    assert.deepEqual(filterGroups(groups, null).map((group) => group.fit), ["strong", "partial", "weak", "missing"]);
    for (const fit of FIT_GROUP_ORDER) {
      const shown = filterGroups(groups, fit);
      assert.deepEqual(shown.map((group) => group.fit), [fit]);
      assert.equal(shown[0].items.length, countByFit(validResponseFixture())[fit]);
    }
    assert.deepEqual(filterGroups(groups, "weak")[0].items, [], "an empty group stays selectable and shows nothing");
  });

  it("announces what a filter shows", () => {
    assert.equal(filterAnnouncement("weak", 2), "Showing 2 Weak requirements.");
    assert.equal(filterAnnouncement("missing", 1), "Showing 1 Not in your files yet requirement.");
    assert.equal(filterAnnouncement("partial", 0), "No requirements are Partial.");
    assert.equal(filterAnnouncement(null, 7), "Showing all 7 requirements.");
  });

  it("has no intro paragraph, KPI tiles or accent stripes, and ends with gaps then report details", () => {
    const page = read("app/page.tsx");
    const panel = read("app/components/JdFitPanel.tsx");
    const report = read("app/components/FitReport.tsx");
    assert.doesNotMatch(page, /FIT_CHECK\.intro/);
    assert.doesNotMatch(panel, /indexed (file|files)|evaluates against/);
    assert.doesNotMatch(report, /border-t-4|ToggleGroup|tileClassName/);
    const order = ["<RequirementBar", "{shown.map(", "<GapsSection", "<ReportDetails"].map((marker) => report.indexOf(marker));
    assert.ok(order.every((index, position) => index > 0 && (position === 0 || index > order[position - 1])), `report order ${order}`);
    assert.doesNotMatch(panel, /Reading requirements, searching your approved experience/);
    assert.match(report, /sticky top-14/, "group headings stay visible under the top bar");
  });
});

describe("Starting an interview from a report", () => {
  const report = (fits: Array<["required" | "preferred", "strong" | "partial" | "weak" | "missing"]>) => {
    const [requirement] = validResponseFixture().requirements;
    return {
      requirements: fits.map(([importance], index) => ({ ...requirement, requirement_id: `R${index + 1}`, text: `Requirement ${index + 1}`, importance })),
      assessments: fits.map(([, fit], index) => ({ requirement_id: `R${index + 1}`, fit, rationale: "", citations: [], downgraded: false })),
    };
  };
  const chosen = (choices: ReturnType<typeof interviewChoices>) => choices?.filter((choice) => choice.selected).map((choice) => choice.requirement.requirement_id);

  it("lists partial, weak and missing requirements, must-haves first, with only weak and missing selected", () => {
    const choices = interviewChoices(report([["preferred", "missing"], ["required", "strong"], ["required", "partial"], ["required", "weak"], ["preferred", "partial"], ["required", "missing"], ["required", "partial"]]), 8);
    assert.deepEqual(choices?.map((choice) => choice.requirement.requirement_id), ["R3", "R4", "R6", "R7", "R1", "R5"]);
    assert.deepEqual(chosen(choices), ["R4", "R6", "R1"]);
  });

  it("selects up to the limit, must-haves before nice-to-haves, and still lists the rest", () => {
    const choices = interviewChoices(report([["preferred", "missing"], ["required", "partial"], ["required", "weak"], ["required", "missing"], ["preferred", "weak"]]), 3);
    assert.equal(choices?.length, 5);
    assert.deepEqual(chosen(choices), ["R3", "R4", "R1"]);
  });

  it("offers nothing without gaps, or while interviews are off", () => {
    assert.equal(interviewChoices(report([["required", "strong"], ["preferred", "strong"]]), 8), null);
    assert.equal(interviewChoices(report([["required", "missing"]]), null), null);
  });

  it("sends only what the interview needs", () => {
    const [choice] = interviewChoices(report([["required", "missing"]]), 8)!;
    const request = interviewStartRequest("ref", "Engineer", [choice]);
    assert.deepEqual(Object.keys(request), ["caller_ref", "job_title", "requirements"]);
    assert.deepEqual(Object.keys(request.requirements[0]).sort(), ["category", "importance", "key_terms", "label", "requirement_id", "text", "years"]);
    assert.equal(request.requirements[0].label, "missing");
  });
});
