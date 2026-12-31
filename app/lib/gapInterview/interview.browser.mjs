// Browser checks for gap interviews: starting from a report, the interview page, the notes check, the list on Fit Check
// and "Evaluate again", and Help. Interviews are on in the owner preview and off in the demo preview.
// Run against loopback Next previews. Every API request is answered here by a small stand-in for the interview server;
// unexpected APIs and external requests are blocked. All data is synthetic.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
const offBase = process.env.DEMO_PREVIEW_URL ? new URL(process.env.DEMO_PREVIEW_URL) : null;
for (const url of [base, offBase].filter(Boolean)) assert.ok(["127.0.0.1", "localhost"].includes(url.hostname), "Loopback preview required");
const shots = process.env.INTERVIEW_SCREENSHOTS;
const browser = await chromium.launch({ headless: true });
const reports = [];

const ID = "11111111-1111-4111-8111-111111111111";
const SOURCE_ID = "notes-file";
const CHECK_ID = "stored-check";
const JD =
  "Platform Engineer (synthetic)\nYou will build and run the dispatch platform's backend services with a small team of engineers.\nRequired: Kubernetes, on-call, Terraform.\nPreferred: Kafka, mentoring.";

const REQUIREMENTS = [
  ["Build REST APIs", "required", "strong"],
  ["Mentor junior engineers", "preferred", "partial"],
  ["Run services on Kubernetes", "required", "missing"],
  ["Own production on-call", "required", "weak"],
  ["Build event-driven systems with Kafka", "preferred", "missing"],
].map(([text, importance, fit], index) => ({ requirement_id: `R${index + 1}`, text, importance, fit }));

/** As stored before linked conditions and investigations existed, so older recent checks are covered too. */
function report(fits = REQUIREMENTS.map((requirement) => requirement.fit)) {
  const labels = REQUIREMENTS.map((requirement, index) => ({ ...requirement, fit: fits[index] }));
  const citation = {
    evidence_handle: "E1", source_id: "s", source_file_name: "Synthetic.docx", revision_id: "r", approved_content_hash: "sha256:synthetic", logical_experience_id: "x", logical_parent_id: "x:p",
    logical_chunk_id: "x:c", evidence_logical_ids: ["e"], experience_title: "Dispatch", experience_type: "project", evidence_kinds: ["contribution"], source_span: { block_id: "b1", start: 0, end: 10 }, quote: "Built APIs",
  };
  return {
    status: "evaluated",
    requirements: labels.map(({ requirement_id, text, importance }) => ({ requirement_id, text, importance, retrieval_query: text, category: "technical-skill", key_terms: [], years: null })),
    assessments: labels.map(({ requirement_id, fit }) => ({ requirement_id, fit, rationale: "Synthetic.", citations: fit === "missing" ? [] : [citation], downgraded: false })),
    gaps: labels.filter(({ fit }) => fit === "weak" || fit === "missing").map(({ requirement_id, text, importance, fit }) => ({ requirement_id, text, importance, fit })),
    diagnostics: {
      model: "synthetic-model", requirement_prompt_version: "req-v1", report_prompt_version: "report-v1", validation_version: "val-v1", deadline_ms: 60_000, max_output_tokens: 8192, requirement_count: labels.length,
      retrieval: {
        version: "retrieval-v1", search_depth: 2, key_term_count: 0, match_count: 8, match_threshold: 0, concurrency: 4, retrieved_count: 10, deduped_evidence_count: 5, context_evidence_count: 5, trimmed_evidence_count: 0,
        context_characters: 1000, context_character_budget: 16_000, context_truncated: false, facts_version: "facts-v1", fact_count: 0, batch_count: 1, experiences_selected: 1, whole_experiences: 1, partial_experiences: 0,
        passages_expanded: 0, stale_experience_count: 0, batch_context_characters: [1000],
      },
      generation: { requirement_repair_attempted: false, report_generated: true, report_repair_attempted: false },
      validation: { downgraded_claim_count: 0, removed_citation_count: 0 },
    },
  };
}
const storedCheck = (extra = {}) => ({ id: CHECK_ID, createdAt: "2026-12-20T10:00:00.000Z", title: "Platform Engineer (synthetic)", jdText: JD, report: report(), ...extra });

const ASKED = [REQUIREMENTS[2], REQUIREMENTS[3], REQUIREMENTS[4]];
const QUESTIONS = [
  ["R3", "What, if anything, have you done with that, or with something close to it?"],
  ["R3", "What, if anything, was your own part in it?"],
  ["R4", "What, if anything, have you done to keep services running outside office hours?"],
  ["R5", "What, if anything, have you built around messages or events?"],
];
const PROPOSED = [
  { answer_id: "q1", requirement_id: "R3", text: "I moved two services to Kubernetes at Northwind.", included: true, left_out_because: null, unclear: false, context: { experience_id: "e1" } },
  { answer_id: "q2", requirement_id: "R4", text: "Yes, for two years", included: true, left_out_because: null, unclear: true, context: null },
  { answer_id: "q3", requirement_id: "R5", text: "We brought in a message queue.", included: false, left_out_because: "no_experience", unclear: false, context: null },
];
const EXPERIENCES = [{ experience_id: "e1", title: "Dispatch Platform", role: "Engineer", organization: "Northwind" }];

/** Answers like the interview routes: one waiting question, a repeat changes nothing, anything else stale is a 409. */
function interviewServer({ at = 0, stage = "asking", outcomes = {} } = {}) {
  const state = {
    exists: true, at, stage, exchanges: [], outcomes: { R3: "open", R4: "open", R5: "open", ...outcomes }, sourceId: stage === "finished" || stage === "awaiting_review" ? SOURCE_ID : null, notes: { proposed: PROPOSED, experiences: EXPERIENCES, error: null },
    notesId: "notes-1", answers: [], saves: [], starts: [], last: null, delayMs: 0, loseNext: false, refuseSave: null,
  };
  state.view = () => ({
    interview_id: ID, path: `/interview/${ID}`, job_title: "Platform Engineer (synthetic)", updated_at: new Date(Date.now() - 5 * 60_000).toISOString(), stage: state.stage,
    pending:
      state.stage === "asking" ? { id: `q${state.at + 1}`, type: "question", payload: { requirement_id: QUESTIONS[state.at][0], text: QUESTIONS[state.at][1] } } : state.stage === "checking_notes" ? { id: state.notesId, type: "notes", payload: state.notes } : null,
    requirements: ASKED.map(({ requirement_id, text, importance }) => ({ requirement_id, text, importance, outcome: state.outcomes[requirement_id], questions_asked: 0 })),
    exchanges: state.exchanges, notes_source_id: state.sourceId,
  });
  state.answer = ({ question_id, action, text = null }) => {
    const input = JSON.stringify([question_id, action, text]);
    if (state.last === input) return true;
    if (state.stage !== "asking" || question_id !== `q${state.at + 1}`) return false;
    state.last = input;
    state.answers.push({ question_id, action, text });
    const [requirement_id, question] = QUESTIONS[state.at];
    state.exchanges = [...state.exchanges, { question_id, requirement_id, question, action, text }];
    let next = state.at + 1;
    if (action !== "answer") {
      state.outcomes[requirement_id] = action === "no_experience" ? "no_experience" : "skipped";
      while (QUESTIONS[next]?.[0] === requirement_id) next++;
    } else if (QUESTIONS[next]?.[0] !== requirement_id) state.outcomes[requirement_id] = "answered";
    if (action === "finish" || !QUESTIONS[next]) state.stage = "checking_notes";
    else state.at = next;
    return true;
  };
  return state;
}

const refusal = (status, code, message) => ({ status, json: { error: { code, message, retryable: false } } });

async function scenario(name, body, { server = interviewServer(), origin = base, path = "/", checks = [], fit = report(), parseFails = false, contextOptions = {} } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", ...contextOptions });
  const unexpected = [];
  const pageErrors = [];
  const file = { status: server.sourceId ? "draft" : "uploaded", calls: [] };
  let fitCalls = 0;
  const source = () => ({
    id: SOURCE_ID, file_name: "Interview notes 2026-12-24.docx", status: file.status, latest_extraction_id: null, latest_draft_revision_id: null, latest_approved_revision_id: null, active_revision_id: null,
    actions: { uploaded: ["extract"], extracted: ["parse"], draft: ["review", "parse"], failed: ["retry-parse"] }[file.status], failure: file.status === "failed" ? { stage: "parsing", code: "parse-failed", message: "The model could not read this file.", recoverable_action: "retry-parse" } : null, cleanup_error: null,
  });
  const indexed = { id: "s", file_name: "Synthetic.docx", status: "indexed", latest_extraction_id: "x", latest_draft_revision_id: null, latest_approved_revision_id: "r", active_revision_id: "r", active_version_number: 1, latest_approved_version_number: 1, actions: [], failure: null, cleanup_error: null };
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin.origin) {
      unexpected.push(request.url());
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const at = `${request.method()} ${url.pathname}`;
    const sent = () => JSON.parse(request.postData() ?? "{}");
    const found = () => (server.exists ? { json: { interview: server.view() } } : refusal(404, "interview-not-found", "This interview does not exist or has expired."));
    if (at === "GET /api/experiences") return route.fulfill({ json: { sources: [indexed] } });
    if (at === "POST /api/jd-fit") {
      fitCalls++;
      return route.fulfill({ json: fit });
    }
    if (at === "GET /api/resume-tailor") return route.fulfill({ json: { enabled: false } });
    if (at === "GET /api/interviews") return route.fulfill({ json: { interviews: server.exists && server.listed !== false ? [server.view()] : [] } });
    if (at === "POST /api/interviews") {
      server.starts.push(sent());
      if (server.loseNext) {
        server.loseNext = false;
        return route.abort("connectionreset");
      }
      server.exists = true;
      return route.fulfill({ status: 201, json: { interview: server.view() } });
    }
    if (at === `GET /api/interviews/${ID}`) return route.fulfill(found());
    if (at === `DELETE /api/interviews/${ID}`) {
      server.exists = false;
      return route.fulfill({ status: 204 });
    }
    if (at === `POST /api/interviews/${ID}/answers`) {
      if (server.delayMs) await new Promise((resolve) => setTimeout(resolve, server.delayMs));
      const applied = server.answer(sent());
      if (server.loseNext) {
        server.loseNext = false;
        return route.abort("connectionreset");
      }
      return route.fulfill(applied ? found() : refusal(409, "question-changed", "This question has already been answered."));
    }
    if (at === `POST /api/interviews/${ID}/notes`) {
      const { items } = sent();
      server.saves.push(items);
      if (server.refuseSave) {
        server.notes = { ...server.notes, error: { code: "demo-quota-reached", message: server.refuseSave } };
        server.notesId = "notes-2";
        server.refuseSave = null;
      } else {
        server.stage = items.length > 0 ? "awaiting_review" : "finished";
        server.sourceId = items.length > 0 ? SOURCE_ID : null;
      }
      return route.fulfill(found());
    }
    if (at === `GET /api/experiences/${SOURCE_ID}`) return route.fulfill({ json: { source: source(), latest_extraction: null, latest_revision: null, approved_versions: [] } });
    if (at === `POST /api/experiences/${SOURCE_ID}/extract`) {
      file.calls.push("extract");
      file.status = "extracted";
      return route.fulfill({ json: {} });
    }
    if (at === `POST /api/experiences/${SOURCE_ID}/parse`) {
      file.calls.push("parse");
      file.status = parseFails ? "failed" : "draft";
      return parseFails ? route.fulfill(refusal(502, "parse-failed", "The model could not read this file.")) : route.fulfill({ json: {} });
    }
    unexpected.push(at);
    return route.abort();
  });
  await context.addInitScript((stored) => {
    if (stored.length && !localStorage.getItem("jdfit.recentChecks.v1")) localStorage.setItem("jdfit.recentChecks.v1", JSON.stringify(stored));
  }, checks);
  context.setDefaultTimeout(15_000);
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(new URL(path, origin).href);
  await body({ page, context, server, file, fitCalls: () => fitCalls });
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
  reports.push({ scenario: name, status: "PASS" });
  await context.close();
}

const interviewPath = `/interview/${ID}`;
const button = (page, name) => page.getByRole("button", { name, exact: true });
const answerBox = (page) => page.getByRole("textbox", { name: "Your answer" });
const question = (page, index) => page.locator("[data-question]").filter({ hasText: QUESTIONS[index][1] });
const noSidewaysScroll = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), "nothing scrolls sideways");
const shot = (page, name) => (shots ? page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }) : null);

try {
  await scenario("start-from-an-older-report", async ({ page, server }) => {
    server.exists = false;
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    await button(page, "Choose what to talk about").click();
    const boxes = page.getByRole("checkbox");
    assert.equal(await boxes.count(), 4, "every requirement below Strong is listed");
    assert.deepEqual(await boxes.evaluateAll((items) => items.map((item) => [item.closest("label").innerText.split("\n")[0], item.checked])), [
      ["Run services on Kubernetes", true],
      ["Own production on-call", true],
      ["Mentor junior engineers", false],
      ["Build event-driven systems with Kafka", true],
    ]);
    await page.getByText("Choose up to 8. 3 chosen.").waitFor();
    await shot(page, "choose");
    server.loseNext = true;
    await button(page, "Start interview").click();
    await page.getByRole("alert").filter({ hasText: "Could not reach the server" }).waitFor();
    await button(page, "Start interview").click();
    await question(page, 0).waitFor();
    const [first, second] = server.starts;
    assert.deepEqual(first, second, "a retried start carries the same reference");
    assert.deepEqual(Object.keys(first), ["caller_ref", "job_title", "requirements"], "no report, citation or job description is sent");
    assert.deepEqual(first.requirements.map((item) => [item.requirement_id, item.label]), [["R3", "missing"], ["R4", "weak"], ["R5", "missing"]]);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("jdfit.recentChecks.v1")));
    assert.deepEqual(stored[0].interviewIds, [ID]);
  }, { checks: [storedCheck()] });

  await scenario("no-offer-without-gaps", async ({ page }) => {
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    await page.getByRole("heading", { name: "Your interviews" }).waitFor();
    assert.equal(await button(page, "Choose what to talk about").count(), 0);
  }, { checks: [storedCheck({ report: report(REQUIREMENTS.map(() => "strong")) })] });

  await scenario("questions-answers-and-announcements", async ({ page, server }) => {
    await question(page, 0).waitFor();
    await page.getByText("Requirement 1 of 3").waitFor();
    await page.getByRole("heading", { name: "Run services on Kubernetes" }).waitFor();
    await page.getByText(/Only your own words are saved/).waitFor();
    for (const name of ["I don't have this", "Skip", "Finish"]) assert.equal(await button(page, name).isEnabled(), true);
    assert.equal(await button(page, "Send answer").isDisabled(), true, "an empty answer cannot be sent");
    // Every change of the live region, so that an announcement made twice is seen.
    await page.evaluate(() => {
      window.said = [];
      const region = [...document.querySelectorAll("main [aria-live=polite]")].at(-1);
      new MutationObserver(() => window.said.push(region.textContent.trim())).observe(region, { childList: true, characterData: true, subtree: true });
    });
    server.delayMs = 500;
    // By keyboard alone: type, send with the shortcut, and carry on typing in the next question.
    await answerBox(page).focus();
    await page.keyboard.type("I moved two services.");
    await page.keyboard.press("ControlOrMeta+Enter");
    const exchange = page.getByRole("list", { name: "Exchange so far" });
    await exchange.getByText("I moved two services.").waitFor();
    assert.equal(server.answers.length, 0, "the answer shows before the server replied");
    assert.equal(await button(page, "Skip").isDisabled(), true);
    assert.equal(await page.locator("form[aria-busy=true]").count(), 1);
    await shot(page, "pending");
    await question(page, 1).waitFor();
    await page.waitForFunction(() => document.activeElement?.id === "interview-answer");
    assert.equal(await answerBox(page).inputValue(), "");
    assert.equal((await page.evaluate(() => window.said)).filter((text) => text.includes("your own part in it")).length, 1, "the next question is announced once");
    await page.keyboard.type("Mostly the manifests.");
    for (const name of ["Send answer", "I don't have this", "Skip", "Finish"]) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), name);
    }
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await question(page, 2).waitFor();
    await page.getByText("Requirement 2 of 3", { exact: true }).waitFor();
    await button(page, "Earlier requirements · 2 answers").click();
    await page.getByText("Mostly the manifests.").waitFor();
    // A reload comes back to the waiting question.
    await page.reload();
    await question(page, 2).waitFor();
    // Unsent text is not dropped by the other choices without asking.
    await answerBox(page).fill("Half a thought");
    await button(page, "Skip").click();
    const confirm = page.getByRole("alertdialog", { name: "Continue without what you typed?" });
    await button(confirm, "Keep writing").click();
    assert.equal(await answerBox(page).inputValue(), "Half a thought");
    await button(page, "Skip").click();
    await button(confirm, "Continue without it").click();
    await question(page, 3).waitFor();
    await button(page, "I don't have this").click();
    await page.getByRole("heading", { name: "Check your notes" }).waitFor();
    assert.deepEqual(server.answers.map((item) => item.action), ["answer", "answer", "skip", "no_experience"]);
  }, { path: interviewPath });

  await scenario("lost-response-is-not-recorded-twice", async ({ page, server }) => {
    await question(page, 0).waitFor();
    await answerBox(page).fill("I moved two services.");
    server.loseNext = true;
    await button(page, "Send answer").click();
    await page.getByRole("alert").filter({ hasText: "Your text is still here" }).waitFor();
    assert.equal(await answerBox(page).inputValue(), "I moved two services.");
    await shot(page, "failed");
    await button(page, "Try again").click();
    await question(page, 1).waitFor();
    assert.equal(server.answers.length, 1);
  }, { path: interviewPath });

  await scenario("stale-second-tab", async ({ page, context, server }) => {
    await question(page, 0).waitFor();
    const second = await context.newPage();
    await second.goto(page.url());
    await question(second, 0).waitFor();
    await answerBox(second).fill("From the second tab");
    await answerBox(page).fill("From the first tab");
    await button(page, "Send answer").click();
    await question(page, 1).waitFor();
    await button(second, "Send answer").click();
    await second.getByRole("status").filter({ hasText: "already answered" }).waitFor();
    await question(second, 1).waitFor();
    assert.equal(await answerBox(second).inputValue(), "From the second tab", "typed text is kept");
    assert.deepEqual(server.answers.map((item) => item.text), ["From the first tab"]);
  }, { path: interviewPath });

  await scenario("leaving-with-unsent-text", async ({ page }) => {
    await question(page, 0).waitFor();
    await answerBox(page).fill("Not sent");
    const experience = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Experience", exact: true });
    await experience.click();
    const warning = page.getByRole("alertdialog", { name: "Leave without sending?" });
    await button(warning, "Stay").click();
    assert.equal(await answerBox(page).inputValue(), "Not sent");
    await page.goBack();
    await button(warning, "Stay").click();
    let asked = 0;
    page.on("dialog", (dialog) => {
      asked++;
      void dialog.accept();
    });
    await page.reload();
    assert.equal(asked, 1, "the browser asks before a reload");
    await question(page, 0).waitFor();
    await answerBox(page).fill("Not sent");
    await experience.click();
    await button(warning, "Leave").click();
    await page.waitForURL("**/experience");
  }, { path: interviewPath });

  await scenario("notes-edited-saved-and-processed", async ({ page, server, file }) => {
    await page.getByRole("heading", { name: "Check your notes" }).waitFor();
    const note = (id) => page.locator(`[data-note=${id}]`);
    await page.getByRole("region", { name: "Dispatch Platform · Engineer · Northwind" }).locator("[data-note=q1]").waitFor();
    await note("q2").getByText(/may be unclear without its question/).waitFor();
    await note("q3").getByText(/you later said you don't have this/).waitFor();
    await page.getByRole("region", { name: "Not in your notes" }).getByText("Build event-driven systems with Kafka").waitFor();
    await shot(page, "notes");
    await note("q2").getByRole("textbox").fill("I was on call for two years.");
    assert.equal(await note("q2").getByText(/may be unclear/).count(), 0, "a completed note is no longer marked");
    await note("q2").getByRole("combobox").selectOption({ label: "Another one…" });
    await button(page, "Save notes").click();
    await note("q2").getByText(/Type the name of the job or project/).waitFor();
    assert.equal(server.saves.length, 0);
    await note("q2").getByRole("textbox", { name: "Name of the job or project" }).fill("Harbour Tools");
    await button(note("q3"), "Restore").click();
    await button(note("q1"), "Leave out").click();
    await button(note("q1"), "Restore").waitFor();
    // A full demo workspace refuses the file: the notes stay, with the reason.
    server.refuseSave = "This demo workspace has used all of its files.";
    await button(page, "Save notes").click();
    await page.getByRole("alert").filter({ hasText: "used all of its files" }).waitFor();
    assert.equal(await note("q2").getByRole("textbox", { name: /^Note/ }).inputValue(), "I was on call for two years.");
    await button(page, "Save notes").click();
    await page.waitForURL(`**/experience/${SOURCE_ID}`);
    await page.getByRole("button", { name: "Start review" }).waitFor();
    assert.deepEqual(file.calls, ["extract", "parse"], "the file is processed like an upload");
    assert.deepEqual(server.saves[1], [
      { answer_id: "q2", text: "I was on call for two years.", context: { name: "Harbour Tools" } },
      { answer_id: "q3", text: "We brought in a message queue.", context: null },
    ]);
  }, { path: interviewPath, server: interviewServer({ stage: "checking_notes", outcomes: { R3: "answered", R4: "answered", R5: "no_experience" } }) });

  await scenario("nothing-to-save", async ({ page, server }) => {
    await page.getByRole("heading", { name: "Check your notes" }).waitFor();
    await button(page.locator("[data-note=q1]"), "Leave out").click();
    await button(page.locator("[data-note=q2]"), "Leave out").click();
    await button(page, "Finish without saving").click();
    await page.getByRole("heading", { name: "This interview is finished" }).waitFor();
    await page.getByText(/No notes were saved/).waitFor();
    await page.getByText("You don't have this").waitFor();
    assert.deepEqual(server.saves, [[]]);
  }, { path: interviewPath, server: interviewServer({ stage: "checking_notes", outcomes: { R3: "answered", R4: "answered", R5: "no_experience" } }) });

  await scenario("parsing-fails-after-saving", async ({ page, server, file }) => {
    await page.getByRole("heading", { name: "Check your notes" }).waitFor();
    await button(page, "Save notes").click();
    await page.waitForURL(`**/experience/${SOURCE_ID}`);
    await page.getByRole("button", { name: "Retry parse" }).waitFor();
    assert.deepEqual(file.calls, ["extract", "parse"]);
    await page.goto(new URL(interviewPath, base).href);
    await page.getByRole("heading", { name: "Your notes are saved" }).waitFor();
    assert.equal(server.saves.length, 1);
  }, { path: interviewPath, server: interviewServer({ stage: "checking_notes" }), parseFails: true });

  await scenario("continue-and-delete-from-fit-check", async ({ page }) => {
    const list = page.getByRole("region", { name: "Your interviews" });
    await list.getByText(/Requirement 3 of 3 · 5 min ago/).waitFor();
    await shot(page, "list");
    await list.getByRole("link", { name: /^Continue/ }).click();
    await question(page, 3).waitFor();
    await page.goto(new URL("/", base).href);
    await list.getByRole("button", { name: /^Delete/ }).click();
    const confirm = page.getByRole("alertdialog", { name: "Delete this interview?" });
    await confirm.getByText(/Notes you already saved from it stay/).waitFor();
    await button(confirm, "Cancel").click();
    await list.getByRole("button", { name: /^Delete/ }).click();
    await button(confirm, "Delete").click();
    await list.waitFor({ state: "detached" });
    await page.goto(new URL(interviewPath, base).href);
    await page.getByRole("heading", { name: "Interview not found" }).waitFor();
  }, { server: interviewServer({ at: 3 }) });

  await scenario("evaluate-again-with-the-original-check", async ({ page, fitCalls }) => {
    await page.getByRole("link", { name: "Evaluate again" }).click();
    await page.getByText(/job description from your interview is filled in/).waitFor();
    assert.equal(await page.getByRole("textbox", { name: "Job description" }).inputValue(), JD);
    assert.equal(fitCalls(), 0, "nothing is evaluated until the user asks");
    await button(page, "Evaluate fit").click();
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    assert.equal(fitCalls(), 1);
    assert.equal(new URL(page.url()).search, "", "a reload shows the new report");
  }, { path: interviewPath, server: interviewServer({ stage: "finished" }), checks: [storedCheck({ interviewIds: [ID] })] });

  await scenario("evaluate-again-without-the-original-check", async ({ page, fitCalls }) => {
    await page.getByRole("link", { name: "Evaluate again" }).click();
    await page.getByText(/no longer has the job description.*Paste it again/).waitFor();
    assert.equal(await page.getByRole("textbox", { name: "Job description" }).inputValue(), "");
    assert.equal(fitCalls(), 0);
  }, { path: interviewPath, server: interviewServer({ stage: "finished" }), checks: [storedCheck()] });

  for (const colorScheme of ["light", "dark"]) {
    await scenario(`phone-${colorScheme}`, async ({ page, server }) => {
      assert.equal(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches), colorScheme === "dark");
      await question(page, 0).waitFor();
      await noSidewaysScroll(page);
      await answerBox(page).fill("I moved two services. ".repeat(20) + "x".repeat(300));
      await button(page, "Send answer").click();
      await question(page, 1).waitFor();
      await noSidewaysScroll(page);
      await shot(page, `phone-question-${colorScheme}`);
      for (const name of ["I don't have this", "Skip", "Finish"]) {
        const box = await button(page, name).boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.height >= 36, `${name} fits`);
      }
      await button(page, "Finish").click();
      await page.getByRole("heading", { name: "Check your notes" }).waitFor();
      await noSidewaysScroll(page);
      await shot(page, `phone-notes-${colorScheme}`);
      server.stage = "asking";
      await page.goto(new URL("/", base).href);
      await button(page, "Choose what to talk about").click();
      await noSidewaysScroll(page);
      await shot(page, `phone-choose-${colorScheme}`);
    }, { path: interviewPath, checks: [storedCheck()], contextOptions: { viewport: { width: 390, height: 844 }, colorScheme } });
  }

  await scenario("help-explains-interviews", async ({ page }) => {
    await page.getByText(/an interview can help you write it down/).waitFor();
    await page.getByText(/sent to Google Gemini to write the next question/).waitFor();
  }, { path: "/help" });

  if (offBase) {
    await scenario("off-hides-the-offer-and-the-help", async ({ page }) => {
      await page.getByRole("heading", { name: "Fit report" }).waitFor();
      // An interview from before stays reachable, so that its notes can be saved or deleted.
      await page.getByRole("heading", { name: "Your interviews" }).waitFor();
      assert.equal(await button(page, "Choose what to talk about").count(), 0);
      await page.goto(new URL("/help", offBase).href);
      await page.getByRole("region", { name: "Demo" }).waitFor();
      assert.equal(await page.getByText(/interview/i).count(), 0);
    }, { origin: offBase, checks: [storedCheck()] });
  }

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser.close();
}
