// Browser checks for the resume bullets section of a report: drafting, waiting, cancelling, failing, sources, "Left
// out", copying, printing, and results kept with a recent check. On in the owner preview and off in the demo preview.
// Run against loopback Next previews. Every API request is answered here except the question whether bullets are
// offered, which the server answers. Unexpected APIs and external requests are blocked. All data is synthetic.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
const offBase = process.env.DEMO_PREVIEW_URL ? new URL(process.env.DEMO_PREVIEW_URL) : null;
for (const url of [base, offBase].filter(Boolean)) assert.ok(["127.0.0.1", "localhost"].includes(url.hostname), "Loopback preview required");
const shots = process.env.BULLETS_SCREENSHOTS;
const browser = await chromium.launch({ headless: true });
const reports = [];

const KEY = "jdfit.recentChecks.v1";
const JD = "Platform Engineer (synthetic)\nYou will build and run backend services with a small team.\nRequired: APIs, Kubernetes, on-call. Preferred: mentoring.";
const REQUIREMENTS = [
  ["Build REST APIs", "required", "strong"],
  ["Mentor junior engineers", "preferred", "partial"],
  ["Run services on Kubernetes", "required", "missing"],
  ["Improve delivery time", "required", "strong"],
].map(([text, importance, fit], index) => ({ requirement_id: `R${index + 1}`, text, importance, fit }));

const REVISION = "22222222-2222-4222-8222-222222222222";
const citation = (experience = "x", title = "Dispatch", quote = "Built the order API with two colleagues.") => ({
  evidence_handle: "E1", source_id: "s", source_file_name: "Synthetic.docx", revision_id: REVISION, approved_content_hash: "sha256:synthetic", logical_experience_id: experience, logical_parent_id: `${experience}:p`,
  logical_chunk_id: `${experience}:c`, evidence_logical_ids: ["e"], experience_title: title, experience_type: "project", evidence_kinds: ["contribution"], source_span: { block_id: "b1", start: 0, end: 10 }, quote,
});

function report(fits = REQUIREMENTS.map(({ fit }) => fit)) {
  const labels = REQUIREMENTS.map((requirement, index) => ({ ...requirement, fit: fits[index] }));
  return {
    status: "evaluated",
    requirements: labels.map(({ requirement_id, text, importance }) => ({ requirement_id, text, importance, retrieval_query: text, category: "technical-skill", key_terms: [], years: null })),
    assessments: labels.map(({ requirement_id, fit }) => ({ requirement_id, fit, rationale: "Synthetic.", citations: fit === "missing" ? [] : [citation()], downgraded: false })),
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

const ready = (bullet_id, text, requirement_ids, cited = citation()) => ({ bullet_id, text, requirement_ids, attribution: "team", experience_title: cited.experience_title, citations: [cited], rounds: 1 });
const FIRST = "Built the order API with two colleagues.";
const LEFT = "Mentored junior engineers across the whole company.";
const result = (extra = {}) => ({
  status: "tailored", completion: "complete",
  bullets: [ready("B1", FIRST, ["R1"]), ready("B2", "Cut the time to a release from ten days to two.", ["R1"], citation("y", "Release Tools", "Releases went from ten days to two."))],
  left_out: [{ bullet_id: "B3", text: LEFT, requirement_ids: ["R2"], reason: "inflated", objections: [{ words: "across the whole company", kind: "inflated", note: "Your files say this was one team." }] }],
  uncovered_requirement_ids: ["R2", "R4"], stale_reference_count: 0, rounds: [{ round: 1, drafted: 3, failed_checks: 0, objected: 1, disputed: 0, passed: 2 }],
  diagnostics: { versions: { writer: "w", critic: "c", checks: "k" }, models: { writer: "m", critic: "m" }, counts: { model_calls: 4, usable_requirements: 3, passages: 3, failed_reviews: 0 }, tokens: { input: 1, output: 1 }, duration_ms: 1 },
  ...extra,
});
const storedCheck = (extra = {}) => ({ id: "stored-check", createdAt: "2026-12-20T10:00:00.000Z", title: "Platform Engineer (synthetic)", jdText: JD, report: report(), ...extra });
const refusal = (status, message, retryable) => ({ status, json: { error: { code: "synthetic", message, retryable } } });

async function scenario(name, body, { origin = base, checks = [storedCheck()], contextOptions = {} } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", ...contextOptions });
  const unexpected = [];
  const pageErrors = [];
  const server = { sent: [], reply: { json: result() }, delayMs: 0, fits: 0, asked: 0 };
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin.origin) {
      unexpected.push(request.url());
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const at = `${request.method()} ${url.pathname}`;
    if (at === "GET /api/resume-tailor") {
      server.asked++;
      return route.continue();
    }
    if (at === "GET /api/experiences") {
      return route.fulfill({ json: { sources: [{ id: "s", file_name: "Synthetic.docx", status: "indexed", latest_extraction_id: "x", latest_draft_revision_id: null, latest_approved_revision_id: "r", active_revision_id: "r", active_version_number: 1, latest_approved_version_number: 1, actions: [], failure: null, cleanup_error: null }] } });
    }
    if (at === "GET /api/interviews") return route.fulfill({ json: { interviews: [] } });
    if (at === "GET /api/experiences/s") return route.fulfill(refusal(404, "Not here.", false));
    if (at === "POST /api/jd-fit") {
      server.fits++;
      return route.fulfill({ json: report() });
    }
    if (at === "POST /api/resume-tailor") {
      server.sent.push(JSON.parse(request.postData()));
      if (server.delayMs) await new Promise((resolve) => setTimeout(resolve, server.delayMs));
      return route.fulfill(server.reply).catch(() => {}); // the page may have cancelled
    }
    unexpected.push(at);
    return route.abort();
  });
  await context.addInitScript(([key, stored]) => {
    if (stored.length && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(stored));
  }, [KEY, checks]);
  context.setDefaultTimeout(15_000);
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(origin.href);
  await page.getByRole("heading", { name: "Fit report" }).waitFor();
  await body({ page, context, server, section: page.locator("[data-resume-bullets]") });
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
  reports.push({ scenario: name, status: "PASS" });
  await context.close();
}

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (page, text) => page.waitForFunction((expected) => document.activeElement?.textContent === expected, text);
const shot = (page, name) => (shots ? page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }) : null);
const settled = (page) => page.waitForLoadState("networkidle");
/** Every change of the page's status line, so that an announcement made twice is seen. */
const listen = (page) =>
  page.evaluate(() => {
    window.said = [];
    const region = document.querySelector("main p.sr-only[aria-live=polite]");
    new MutationObserver(() => window.said.push(region.textContent.trim())).observe(region, { childList: true, characterData: true, subtree: true });
  });

try {
  await scenario("drafting-by-keyboard", async ({ page, server, section }) => {
    await button(section, "Draft resume bullets").waitFor();
    assert.equal(server.sent.length, 0, "a report that is only viewed asks for nothing");
    const order = await page.evaluate(() => {
      const interview = [...document.querySelectorAll("h3")].find((item) => item.textContent === "Have you done some of these?");
      const bullets = document.querySelector("[data-resume-bullets]");
      return Boolean(interview && interview.compareDocumentPosition(bullets) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert.ok(order, "after the interview offer");
    await shot(page, "offer");
    await listen(page);
    server.delayMs = 800;
    await button(section, "Draft resume bullets").focus();
    await page.keyboard.press("Enter");
    await section.getByText("Drafting and checking bullets…").waitFor();
    await focused(page, "Cancel");
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    await shot(page, "waiting");
    await section.getByText(FIRST, { exact: true }).waitFor();
    await focused(page, "Resume bullets");
    assert.deepEqual(await page.evaluate(() => window.said), ["Drafting and checking bullets…", "2 resume bullets ready. 1 left out."]);
    assert.equal(server.sent.length, 1);
    assert.deepEqual(Object.keys(server.sent[0]), ["requirements"]);
    assert.deepEqual(server.sent[0].requirements.map(({ requirement_id }) => requirement_id), ["R1", "R2", "R4"], "Strong and Partial only");
    assert.ok(!JSON.stringify(server.sent[0]).includes("Built the order API"), "no quote is sent");
    assert.deepEqual(await section.getByRole("heading", { level: 4 }).allTextContents(), ["Dispatch", "Release Tools", "Not covered by a bullet"]);
    for (const text of ["Mentor junior engineers", "Improve delivery time"]) await section.getByRole("listitem").filter({ hasText: text }).waitFor();
    // Sources open by keyboard and lead to the passage.
    await button(section, "Sources (1)").first().focus();
    await page.keyboard.press("Enter");
    const link = section.getByRole("link", { name: "Open in source" });
    await link.waitFor();
    assert.equal(await link.getAttribute("href"), `/experience/s?cite=b1:0:10&rev=${REVISION}&check=stored-check&req=R1`);
    // The fit colours stay with the report.
    assert.equal(await section.locator("[class*='fit-']").count(), 0);
    await link.click();
    await page.waitForURL(/\/experience\/s\?cite=b1:0:10/);
  });

  await scenario("left-out-is-not-copyable-or-printed", async ({ page, section }) => {
    await button(section, "Draft resume bullets").click();
    await section.getByText(FIRST, { exact: true }).waitFor();
    assert.equal(await section.getByText(LEFT).count(), 0, "collapsed at first");
    await button(section, "Left out (1)").click();
    await section.getByText(LEFT).waitFor();
    await section.getByText("It says more than your files do.").waitFor();
    await section.getByText("“across the whole company”: Your files say this was one team.").waitFor();
    assert.equal(await section.getByRole("button", { name: /^Copy/ }).count(), 3, "two bullets and Copy all");
    await shot(page, "result");
    await button(section, "Copy all").click();
    await page.getByText("2 bullets copied.").waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), `Dispatch\n• ${FIRST}\n\nRelease Tools\n• Cut the time to a release from ten days to two.`);
    await button(section, `Copy bullet: ${FIRST}`).click();
    await page.getByText("Bullet copied.").waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), FIRST);
    await page.emulateMedia({ media: "print" });
    assert.equal(await section.getByText(FIRST, { exact: true }).isVisible(), true);
    for (const text of [LEFT, "Left out (1)", "Copy all", "Draft again", "Sources (1)"]) assert.equal(await section.getByText(text).first().isVisible(), false, `${text} is not printed`);
  }, { contextOptions: { permissions: ["clipboard-read", "clipboard-write"] } });

  await scenario("copy-failure-is-shown-beside-the-control", async ({ page, section }) => {
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) } }));
    await button(section, "Copy all").click();
    await section.getByRole("alert").filter({ hasText: "Could not copy" }).waitFor();
  }, { checks: [storedCheck({ tailoring: result() })] });

  await scenario("kept-with-the-check", async ({ page, server, section }) => {
    await button(section, "Draft resume bullets").click();
    await section.getByText(FIRST, { exact: true }).waitFor();
    await page.reload();
    await section.getByText(FIRST, { exact: true }).waitFor();
    await settled(page);
    assert.equal(server.sent.length, 1, "a reload drafts nothing");
    assert.equal(server.fits, 0);
    // Drafting again keeps the old bullets until the new ones are there, also when it fails.
    server.delayMs = 400;
    server.reply = refusal(502, "The drafted bullets could not be reviewed. Try again.", true);
    await button(section, "Draft again").click();
    await button(section, "Cancel").waitFor();
    assert.equal(await section.getByText(FIRST, { exact: true }).isVisible(), true);
    await section.getByRole("alert").filter({ hasText: "Your earlier bullets are still here." }).waitFor();
    await focused(page, "Try again");
    server.reply = { json: result({ bullets: [ready("B1", "Built the order API.", ["R1"])], left_out: [], uncovered_requirement_ids: [] }) };
    await button(section, "Try again").click();
    await section.getByText("Built the order API.", { exact: true }).waitFor();
    assert.equal(await section.getByText(FIRST, { exact: true }).count(), 0);
    assert.equal(await section.getByText(/Left out|Not covered/).count(), 0);
    // From the menu, without a reload.
    await button(page, "New check").click();
    await button(page, "Recent (1)").click();
    await page.getByRole("button", { name: /^Platform Engineer/ }).click();
    await section.getByText("Built the order API.", { exact: true }).waitFor();
    assert.equal(server.sent.length, 3);
    // Nothing is drafted from a report that is out of date, and its bullets come back with it.
    await button(page, "Edit job description").click();
    await page.getByRole("textbox", { name: "Job description" }).fill(`${JD} Changed.`);
    await page.getByText("This report is for the previous job description.").waitFor();
    assert.equal(await section.count(), 0);
    await page.getByRole("textbox", { name: "Job description" }).fill(JD);
    await section.getByText("Built the order API.", { exact: true }).waitFor();
  });

  await scenario("cancel", async ({ page, server, section }) => {
    await listen(page);
    server.delayMs = 1_500;
    await button(section, "Draft resume bullets").click();
    await button(section, "Cancel").click();
    await focused(page, "Draft resume bullets");
    assert.equal(await section.getByRole("alert").count(), 0);
    await page.waitForTimeout(1_800);
    assert.equal(await section.getByText(FIRST, { exact: true }).count(), 0, "a late answer changes nothing");
    assert.deepEqual(await page.evaluate(() => window.said), ["Drafting and checking bullets…", "Drafting cancelled."]);
  });

  await scenario("leaving-the-page-stops-a-run", async ({ page, server, section }) => {
    server.delayMs = 1_500;
    await button(section, "Draft resume bullets").click();
    await button(section, "Cancel").waitFor();
    const nav = page.getByRole("navigation", { name: "Primary" });
    await nav.getByRole("link", { name: "Help", exact: true }).click();
    await page.getByRole("heading", { name: "Help", level: 1 }).waitFor();
    await nav.getByRole("link", { name: "Fit Check", exact: true }).click();
    await button(section, "Draft resume bullets").waitFor();
    assert.equal(await section.getByRole("alert").count(), 0);
  });

  await scenario("refused-and-nothing-to-draft", async ({ page, server, section }) => {
    server.reply = refusal(429, "This demo workspace has used its 3 resume bullet runs.", false);
    await button(section, "Draft resume bullets").click();
    await section.getByRole("alert").filter({ hasText: "has used its 3 resume bullet runs" }).waitFor();
    assert.equal(await section.getByRole("button").count(), 0, "a refusal is not worth another try");
    await page.reload();
    server.reply = { json: result({ status: "nothing_to_tailor", bullets: [], left_out: [], uncovered_requirement_ids: ["R1", "R2", "R4"], stale_reference_count: 1, rounds: [] }) };
    await button(section, "Draft resume bullets").click();
    await section.getByText("There is nothing to draft from.", { exact: false }).waitFor();
  });

  await scenario("partial-result-with-none-ready", async ({ section }) => {
    await section.getByText("No bullet passed the check this time.").waitFor();
    await section.getByText("Time ran out").waitFor();
    await section.getByText("2 passages in this report come from files that have changed since").waitFor();
    assert.equal(await button(section, "Copy all").count(), 0);
  }, { checks: [storedCheck({ tailoring: result({ completion: "partial", bullets: [], stale_reference_count: 2, uncovered_requirement_ids: ["R1", "R2", "R4"] }) })] });

  await scenario("unreadable-bullets-do-not-cost-the-report", async ({ section }) => {
    await button(section, "Draft resume bullets").waitFor();
  }, { checks: [storedCheck({ tailoring: { bullets: "?" } })] });

  await scenario("no-usable-requirement", async ({ page, server, section }) => {
    await settled(page);
    assert.equal(await section.count(), 0);
    assert.equal(server.asked, 0);
  }, { checks: [storedCheck({ report: report(["weak", "missing", "missing", "weak"]) })] });

  for (const colorScheme of ["light", "dark"]) {
    await scenario(`phone-${colorScheme}`, async ({ page, section }) => {
      await button(section, "Sources (1)").first().click();
      await section.getByRole("link", { name: "Open in source" }).waitFor();
      await button(section, "Left out (1)").click();
      await section.getByText("across-the-whole").waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), "nothing scrolls sideways");
      const inside = await section.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return [...element.querySelectorAll("*")].every((item) => {
          const { left, right, width } = item.getBoundingClientRect();
          return width === 0 || (left >= box.left - 0.5 && right <= box.right + 0.5);
        });
      });
      assert.ok(inside, "everything stays inside the section");
      await shot(page, `phone-${colorScheme}`);
    }, {
      contextOptions: { viewport: { width: 390, height: 844 }, colorScheme },
      checks: [storedCheck({ tailoring: result({
        bullets: [ready("B1", `Built the ${"verylongword".repeat(8)} and kept it running with two colleagues through three seasons of heavy orders.`, ["R1", "R2"], citation("x", `Dispatch${"platform".repeat(9)}`, `Quoted ${"withoutspaces".repeat(9)}`))],
        uncovered_requirement_ids: ["R4"],
        left_out: [{ ...result().left_out[0], text: `across-the-whole ${"company".repeat(14)}` }],
      }) })],
    });
  }

  if (offBase) {
    await scenario("off-hides-the-section", async ({ page, server, section }) => {
      await settled(page);
      assert.equal(server.asked, 1);
      assert.equal(await section.count(), 0);
    }, { origin: offBase, checks: [storedCheck({ tailoring: result() })] });
  }

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser.close();
}
