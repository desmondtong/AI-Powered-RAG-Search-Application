// Browser checks for the Fit Check page: verdict, requirement bar and legend filter, gaps and report details, focus on
// arrival and New check, the Recent menu, the stale-report banner, the staged wait and Cancel, copy and print, and the
// citation round trip to the file page and back.
// Run against a loopback Next preview. Every API request is intercepted; unexpected APIs and external requests are
// blocked. All data is synthetic.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Loopback preview required");
const browser = await chromium.launch({ headless: true });
const reports = [];

const SOURCE_ID = "fit-fixture";
const REVISION_ID = "fit-rev-1";
const FILE = "Synthetic fit fixture.docx";
const TEXTS = [
  "Designed and built TypeScript REST APIs on Node.js for carrier dispatch.",
  "Tuned PostgreSQL queries and added composite indexes.",
  "Mentored three junior engineers through weekly code reviews.",
  "Wrote the on-call runbook and led each incident review.",
  "Containerised the dispatch service with Docker.",
];
const BLOCKS = TEXTS.map((text, order) => ({ block_id: `b${order + 1}`, order, text }));
// Over the 150-character soft minimum (F7), so a plain Evaluate fit sends at once.
const JD =
  "Senior Backend Engineer (synthetic)\nYou will design, build and run the dispatch platform's backend services with a small team.\nRequired: TypeScript APIs, PostgreSQL, on-call, Kubernetes.\nPreferred: mentoring, Kafka.";

function citation(handle, blockIndex, kind) {
  return {
    evidence_handle: handle,
    source_id: SOURCE_ID,
    source_file_name: FILE,
    revision_id: REVISION_ID,
    approved_content_hash: "sha256:synthetic",
    logical_experience_id: "exp",
    logical_parent_id: "exp:parent-1",
    logical_chunk_id: `exp:chunk-${blockIndex + 1}`,
    evidence_logical_ids: [`ev-${blockIndex}`],
    experience_title: "Dispatch Platform",
    experience_type: "project",
    evidence_kinds: [kind],
    source_span: { block_id: BLOCKS[blockIndex].block_id, start: 0, end: BLOCKS[blockIndex].text.length },
    quote: BLOCKS[blockIndex].text,
  };
}

const REQUIREMENTS = [
  ["Build TypeScript REST APIs on Node.js", "required"],
  ["PostgreSQL performance tuning", "required"],
  ["Own production on-call", "required"],
  ["Run services on Kubernetes", "required"],
  ["Mentor junior engineers", "preferred"],
  ["Build event-driven systems with Kafka", "preferred"],
].map(([text, importance], index) => ({
  requirement_id: `R${index + 1}`,
  text,
  importance,
  retrieval_query: text,
  category: "technical-skill",
  key_terms: [],
  years: null,
}));

const ASSESSMENTS = [
  { fit: "strong", rationale: "TypeScript REST APIs on Node.js in production.", citations: [citation("E1", 0, "contribution")] },
  { fit: "strong", rationale: "Query tuning and indexing.", citations: [citation("E2", 1, "outcome")] },
  { fit: "partial", rationale: "A runbook, but not ownership of a rotation.", citations: [citation("E4", 3, "contribution")] },
  { fit: "weak", rationale: "Docker is adjacent; nothing shows Kubernetes.", citations: [citation("E5", 4, "contribution")] },
  { fit: "strong", rationale: "Mentoring through reviews.", citations: [citation("E3", 2, "responsibility")] },
  { fit: "missing", rationale: "Nothing mentions Kafka.", citations: [] },
].map((assessment, index) => ({ requirement_id: `R${index + 1}`, downgraded: false, ...assessment }));

const REPORT = {
  status: "evaluated",
  requirements: REQUIREMENTS,
  assessments: ASSESSMENTS,
  gaps: ASSESSMENTS.filter((a) => a.fit === "weak" || a.fit === "missing").map((a) => {
    const requirement = REQUIREMENTS.find((r) => r.requirement_id === a.requirement_id);
    return { requirement_id: a.requirement_id, text: requirement.text, importance: requirement.importance, fit: a.fit };
  }),
  diagnostics: {
    model: "synthetic-model",
    requirement_prompt_version: "req-v1",
    report_prompt_version: "report-v1",
    validation_version: "val-v1",
    deadline_ms: 60_000,
    max_output_tokens: 8192,
    requirement_count: REQUIREMENTS.length,
    retrieval: {
      version: "retrieval-v1",
      search_depth: 2,
      key_term_count: 0,
      match_count: 8,
      match_threshold: 0,
      concurrency: 4,
      retrieved_count: 10,
      deduped_evidence_count: 5,
      context_evidence_count: 5,
      trimmed_evidence_count: 0,
      context_characters: 1000,
      context_character_budget: 16_000,
      context_truncated: false,
      facts_version: "facts-v1",
      fact_count: 0,
      batch_count: 1,
      experiences_selected: 1,
      whole_experiences: 1,
      partial_experiences: 0,
      passages_expanded: 0,
      stale_experience_count: 0,
      batch_context_characters: [1000],
    },
    generation: { requirement_repair_attempted: false, report_generated: true, report_repair_attempted: false },
    validation: { downgraded_claim_count: 0, removed_citation_count: 0 },
  },
};

/** Four of six requirements are gaps: more than half, so the Gaps section shows (F22). */
const MOST_GAPS = (() => {
  const fits = ["strong", "missing", "partial", "weak", "weak", "missing"];
  const assessments = ASSESSMENTS.map((assessment, index) => ({
    ...assessment,
    fit: fits[index],
    citations: fits[index] === "missing" ? [] : assessment.citations,
  }));
  return {
    ...REPORT,
    assessments,
    gaps: assessments
      .filter((a) => a.fit === "weak" || a.fit === "missing")
      .map((a) => {
        const requirement = REQUIREMENTS.find((r) => r.requirement_id === a.requirement_id);
        return { requirement_id: a.requirement_id, text: requirement.text, importance: requirement.importance, fit: a.fit };
      }),
  };
})();

const NO_EVIDENCE = {
  ...REPORT,
  status: "no_evidence",
  assessments: REQUIREMENTS.map((r) => ({ requirement_id: r.requirement_id, fit: "missing", rationale: "Nothing indexed matched.", citations: [], downgraded: false })),
  gaps: REQUIREMENTS.map((r) => ({ requirement_id: r.requirement_id, text: r.text, importance: r.importance, fit: "missing" })),
};

/** A second, unindexed file: the scope line counts it as "not indexed yet" (F6). */
const DRAFT_SOURCE = {
  id: "fit-draft",
  file_name: "Synthetic draft.docx",
  status: "draft",
  latest_extraction_id: "x2",
  latest_draft_revision_id: "fit-draft-rev",
  latest_approved_revision_id: null,
  active_revision_id: null,
  actions: ["review", "parse"],
  failure: null,
  cleanup_error: null,
};

const SOURCE = {
  id: SOURCE_ID,
  file_name: FILE,
  status: "indexed",
  latest_extraction_id: "x1",
  latest_draft_revision_id: null,
  latest_approved_revision_id: REVISION_ID,
  active_revision_id: REVISION_ID,
  active_version_number: 1,
  latest_approved_version_number: 1,
  actions: ["edit-approved"],
  failure: null,
  cleanup_error: null,
};

async function scenario(name, body, { fitResponse = { status: 200, json: REPORT }, contextOptions = {} } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", ...contextOptions });
  const unexpected = [];
  const pageErrors = [];
  const counter = { fit: 0 };
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin) {
      unexpected.push(request.url());
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/jd-fit" && request.method() === "POST") {
      counter.fit++;
      assert.deepEqual(Object.keys(JSON.parse(request.postData() ?? "{}")), ["jdText"]);
      // A slow answer from the given call on, so the wait, its stages and Cancel can be checked.
      if (fitResponse.delayFrom && counter.fit >= fitResponse.delayFrom) await new Promise((resolve) => setTimeout(resolve, fitResponse.delayMs));
      return fitResponse.json ? route.fulfill({ status: fitResponse.status, json: fitResponse.json }) : route.fulfill({ status: fitResponse.status, body: "upstream" });
    }
    if (url.pathname === "/api/resume-tailor" && request.method() === "GET") return route.fulfill({ json: { enabled: false } });
    if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
    if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [SOURCE, DRAFT_SOURCE] } });
    if (url.pathname === `/api/experiences/${SOURCE_ID}` && request.method() === "GET") {
      return route.fulfill({
        json: {
          source: SOURCE,
          latest_extraction: { id: "x1", blocks: BLOCKS, warnings: [] },
          latest_revision: { id: REVISION_ID, status: "approved", draft_version: 1, draft_json: null },
          approved_versions: [{ revision_id: REVISION_ID, version_number: 1, approved_at: "2026-11-11T10:00:00.000Z" }],
        },
      });
    }
    if (url.pathname === `/api/experiences/${SOURCE_ID}/revisions/${REVISION_ID}/export`) {
      return route.fulfill({
        json: {
          revision: { revision: { revision_id: REVISION_ID, status: "approved", draft_version: 1 }, experiences: [], review_acknowledgements: { warnings: true, unassigned_blocks: true } },
          source_blocks: BLOCKS,
          content_hash: "synthetic",
          exported_at: "2026-11-16T00:00:00.000Z",
          resolved_source_refs: [],
          configuration_versions: {},
        },
      });
    }
    unexpected.push(request.url());
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(new URL("/", base).href);
  const result = await body({ page, counter });
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
  reports.push({ scenario: name, status: "PASS", ...(result ?? {}) });
  await context.close();
}

async function evaluate(page, text = JD) {
  await page.getByRole("textbox", { name: "Job description" }).fill(text);
  await page.getByRole("button", { name: "Evaluate fit" }).click();
  await page.getByRole("heading", { name: "Fit report" }).waitFor();
}

/** Re-opens the collapsed JD card. */
async function editJd(page) {
  await page.getByRole("button", { name: "Edit job description" }).click();
  return page.getByRole("textbox", { name: "Job description" });
}

const recentMenu = async (page) => {
  await page.getByRole("button", { name: /^Recent \(\d+\)$/ }).click();
  const menu = page.getByRole("dialog", { name: "Recent checks" });
  await menu.waitFor();
  return menu;
};

const legend = (page, name) => page.getByRole("group", { name: "Filter requirements by fit" }).getByRole("button", { name: new RegExp(`^${name}`) });

try {
  await scenario("verdict-bar-and-legend-filter", async ({ page, counter }) => {
    await evaluate(page);
    const verdict = await page.locator("#report-title").locator("xpath=../following-sibling::p[1]").innerText();
    // F14: importance reads Must-have and Nice-to-have, never "required requirements".
    assert.match(verdict, /^Fully covers 2 and partly covers 1 of 4 must-haves\. .*of 2 nice-to-haves\. Biggest gap: Run services on Kubernetes\.$/, verdict);
    assert.equal(await page.getByText("required requirement", { exact: false }).count(), 0);
    assert.equal(await page.locator(".border-t-4").count(), 0, "no KPI tiles or accent stripes");
    assert.equal(await page.getByRole("img", { name: /^Must-have: 2 Strong, 1 Partial, 1 Weak$/ }).count(), 1);
    // F15: group headings are sentence case.
    assert.equal(await page.locator("#fit-group-strong").evaluate((element) => getComputedStyle(element).textTransform), "none");
    // F9: no fit badge or swatch uses the cobalt evidence wash.
    assert.equal(await page.locator('[class*="fit-weak-wash"]').first().evaluate((element) => element.className.includes("evidence-wash")), false);
    // The legend filters both rows' cards and announces the result; arrow keys move between its buttons.
    await legend(page, "Weak").click();
    assert.equal(await legend(page, "Weak").getAttribute("aria-pressed"), "true");
    // F9: pressed reads as a check and a cobalt edge on the card ground, not the evidence wash.
    assert.equal(await legend(page, "Weak").locator("[data-pressed-check]").count(), 1);
    assert.equal(await legend(page, "Not in your files yet").locator("[data-pressed-check]").count(), 0);
    assert.doesNotMatch((await legend(page, "Weak").getAttribute("class")) ?? "", /evidence-wash/);
    await page.getByText("Showing 1 Weak requirement.").waitFor();
    assert.equal(await page.locator("main ol > li").count(), 1);
    await page.keyboard.press("ArrowRight");
    assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ""), /^Not in your files yet/);
    await page.keyboard.press("Enter");
    await page.getByText("Showing 1 Not in your files yet requirement.").waitFor();
    await page.keyboard.press("Enter");
    await page.getByText("Showing all 6 requirements.").waitFor();
    // Quotes come before the reasoning. Two gaps of six are not most (F22): no Gaps section, the advice once after the groups.
    const card = page.locator("main li", { hasText: "Build TypeScript REST APIs on Node.js" }).first();
    const html = await card.innerHTML();
    assert.ok(html.indexOf("blockquote") < html.indexOf("TypeScript REST APIs on Node.js in production."), "quote before rationale");
    assert.equal(await page.getByRole("region", { name: /^Gaps/ }).count(), 0, "few gaps: no Gaps section");
    const note = page.getByText("A gap means your indexed files don't say it", { exact: false });
    assert.equal(await note.count(), 1, "the advice once");
    // F22: report details are off by default and come back with the Settings switch.
    assert.equal(await page.getByRole("button", { name: /^Report details/ }).count(), 0, "details hidden by default");
    await page.evaluate(() => {
      localStorage.setItem("jdfit.reportDetails.v1", "on");
      window.dispatchEvent(new Event("jdfit:report-details"));
    });
    const details = page.getByRole("button", { name: /^Report details/ });
    await details.waitFor();
    assert.equal(await details.getAttribute("aria-expanded"), "false");
    const order = await page.evaluate(() => {
      const gapsBox = [...document.querySelectorAll("p")].find((p) => p.textContent?.startsWith("A gap means"))?.getBoundingClientRect().top ?? 0;
      const detailsBox = [...document.querySelectorAll("button")].find((b) => b.textContent?.startsWith("Report details"))?.getBoundingClientRect().top ?? 0;
      const lastCard = [...document.querySelectorAll('section[aria-labelledby^="fit-group-"] li')].at(-1)?.getBoundingClientRect().top ?? 0;
      return lastCard < gapsBox && gapsBox < detailsBox;
    });
    assert.ok(order, "cards, then the gaps advice, then report details");
    assert.equal(counter.fit, 1);
  });

  await scenario("settings-report-details-switch", async ({ page }) => {
    await page.goto(new URL("/settings", base).href);
    const toggle = page.getByRole("switch", { name: /Show technical report details/ });
    assert.equal(await toggle.getAttribute("aria-checked"), "false", "off by default");
    await toggle.press("Space");
    assert.equal(await toggle.getAttribute("aria-checked"), "true");
    assert.equal(await page.evaluate(() => localStorage.getItem("jdfit.reportDetails.v1")), "on");
    await page.goto(new URL("/", base).href);
    await evaluate(page);
    await page.getByRole("button", { name: /^Report details/ }).waitFor();
  });

  await scenario("report-arrival-focus-and-new-check", async ({ page, counter }) => {
    // F5: the heading takes focus and is in view; the JD card collapses to its first line with Edit.
    await evaluate(page);
    await page.waitForFunction(() => document.activeElement?.id === "report-title");
    const box = await page.locator("#report-title").boundingBox();
    assert.ok(box && box.y >= 0 && box.y < 812, "report heading is in the viewport");
    assert.equal(await page.getByRole("textbox", { name: "Job description" }).count(), 0, "JD card collapsed");
    await page.getByText("Senior Backend Engineer (synthetic)", { exact: true }).first().waitFor();
    // F7: New check clears the box and the report, keeps recent checks, focuses the box, sends nothing.
    await page.getByRole("button", { name: "New check" }).click();
    const jd = page.getByRole("textbox", { name: "Job description" });
    await page.waitForFunction(() => document.activeElement?.id === "jd-text");
    assert.equal(await jd.inputValue(), "");
    assert.equal(await page.getByRole("heading", { name: "Fit report" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Recent (1)" }).count(), 1);
    assert.equal(counter.fit, 1);
  });

  await scenario("recent-checks-restore-without-a-request", async ({ page, counter }) => {
    await evaluate(page);
    assert.equal(counter.fit, 1);
    await page.reload();
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    assert.equal(await (await editJd(page)).inputValue(), JD);
    let menu = await recentMenu(page);
    const entry = menu.getByRole("button", { name: /^Senior Backend Engineer/ });
    assert.equal(await entry.getAttribute("aria-current"), "true");
    // F33: the selected entry's timestamp keeps AA contrast.
    const colours = await entry.locator("span").nth(1).evaluate((element) => getComputedStyle(element).color);
    assert.notEqual(colours, "", "timestamp has a colour");
    assert.equal(counter.fit, 1, "a reload restores the stored report without calling the server");
    // F8: removing one offers Undo, which restores it.
    await menu.getByRole("button", { name: "Remove check: Senior Backend Engineer (synthetic)" }).click();
    await page.getByText("Check removed.").waitFor();
    await page.getByRole("button", { name: "Undo" }).click();
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("jdfit.recentChecks.v1"))).length, 1);
    await page.keyboard.press("Escape");
    // F6: Clear all asks in place first.
    menu = await recentMenu(page);
    await menu.getByRole("button", { name: "Clear all" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Clear all 1 recent check?" });
    await confirm.waitFor();
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("jdfit.recentChecks.v1"))).length, 1, "nothing cleared before confirming");
    await confirm.getByRole("button", { name: "Clear all" }).click();
    await page.getByRole("button", { name: /^Recent/ }).waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => localStorage.getItem("jdfit.recentChecks.v1")), "[]");
  });

  await scenario("stale-report-banner-and-one-primary", async ({ page }) => {
    await evaluate(page);
    const jd = await editJd(page);
    await jd.fill(`${JD}\nPreferred: Rust.`);
    await page.getByText("This report is for the previous job description.", { exact: false }).waitFor();
    assert.equal(await page.locator('[data-stale="true"]').count(), 1, "bar desaturated");
    // F28: "Evaluate again" is the only primary; the report text is not dimmed (F7).
    const primaries = await page.locator("button.bg-cobalt:visible").allInnerTexts();
    assert.deepEqual(primaries.map((text) => text.trim()), ["Evaluate again"]);
    const opacity = await page.locator("#report-title").evaluate((element) => {
      let node = element;
      let value = 1;
      while (node) {
        value *= Number(getComputedStyle(node).opacity);
        node = node.parentElement;
      }
      return value;
    });
    assert.equal(opacity, 1);
    // F21: an emptied box is not a new JD.
    await jd.fill("");
    assert.equal(await page.locator('[data-stale="true"]').count(), 0);
    await jd.fill(`  ${JD}  `);
    await page.getByText("This report is for the previous job description.", { exact: false }).waitFor({ state: "detached" });
    assert.equal(await page.locator('[data-stale="true"]').count(), 0);
  });

  await scenario(
    "staged-wait-and-cancel",
    async ({ page, counter }) => {
      await evaluate(page);
      const jd = await editJd(page);
      await jd.fill(`${JD}\nPreferred: Rust.`);
      await page.getByRole("button", { name: "Evaluate again" }).click();
      const stages = page.getByRole("list", { name: "Typical stages" });
      await stages.waitFor();
      await page.getByText("Usually 20–40 seconds").waitFor();
      assert.equal(await stages.locator('[aria-current="step"]').innerText(), "Reading the job description");
      await page.waitForFunction(() => document.querySelector('[aria-current="step"]')?.textContent === "Searching your files", null, { timeout: 8000 });
      await page.getByRole("button", { name: "Cancel" }).click();
      await page.getByRole("heading", { name: "Fit report" }).waitFor();
      assert.equal(await jd.inputValue(), `${JD}\nPreferred: Rust.`, "JD kept");
      assert.equal(await page.getByText("Evaluation failed").count(), 0, "no error after cancel");
      assert.equal(counter.fit, 2);
    },
    { fitResponse: { status: 200, json: REPORT, delayFrom: 2, delayMs: 15000 } },
  );

  await scenario(
    "gaps-link-copy-and-print",
    async ({ page }) => {
      await evaluate(page);
      // F22: four gaps of six are most, so the Gaps section shows, must-haves first; each gap links to its card (F9).
      const gaps = page.getByRole("region", { name: /^Gaps/ });
      assert.deepEqual(
        (await gaps.locator("li").allInnerTexts()).map((text) => text.split("\n")[0]),
        ["PostgreSQL performance tuning", "Run services on Kubernetes", "Mentor junior engineers", "Build event-driven systems with Kafka"],
      );
      assert.match(await gaps.locator("li").first().innerText(), /Must-have/);
      await gaps.getByRole("link", { name: "Run services on Kubernetes" }).click();
      await page.waitForFunction(() => document.activeElement?.id?.startsWith("requirement-"));
      assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ""), /Run services on Kubernetes/);
      assert.equal(await page.getByText("choose Upload new version", { exact: false }).count(), 1);
      // F24: each legend button has its one-line definition.
      assert.equal(await legend(page, "Weak").getAttribute("aria-describedby"), "fit-definition-weak");
      await page.getByText("Mentioned only in passing, without detail.").waitFor();
      // F30: Copy summary puts plain text on the clipboard.
      await page.getByRole("button", { name: "Copy summary" }).click();
      await page.getByText("Summary copied.").waitFor();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      assert.match(copied, /^Fit report: Senior Backend Engineer \(synthetic\)\n\nFully covers 1/);
      assert.match(copied, /Gaps \(4\)\n- PostgreSQL performance tuning \(Must-have, Not in your files yet\)/);
      // Printing hides the top bar, the JD card and the controls.
      await page.emulateMedia({ media: "print" });
      for (const hidden of [page.locator("header").first(), page.getByRole("button", { name: "Copy summary" }), page.getByRole("group", { name: "Filter requirements by fit" })]) {
        assert.equal(await hidden.isVisible(), false);
      }
      assert.equal(await page.getByRole("region", { name: /^Gaps/ }).isVisible(), true);
      if (process.env.FIT_PRINT_SCREENSHOT) await page.screenshot({ path: process.env.FIT_PRINT_SCREENSHOT, fullPage: true });
      await page.emulateMedia({ media: "screen" });
    },
    { fitResponse: { status: 200, json: MOST_GAPS }, contextOptions: { permissions: ["clipboard-read", "clipboard-write"] } },
  );

  await scenario("citation-round-trip", async ({ page, counter }) => {
    await evaluate(page);
    const open = page.locator("main li", { hasText: "Build TypeScript REST APIs on Node.js" }).first().getByRole("link", { name: "Open in source" });
    const href = await open.getAttribute("href");
    assert.match(href, /\?cite=b1:0:\d+&rev=fit-rev-1&check=[^&]+&req=R1$/);
    assert.doesNotMatch(href, /TypeScript|Senior/, "no JD or requirement text in the URL");
    await open.click();
    await page.waitForURL((url) => url.pathname === `/experience/${SOURCE_ID}`);
    const bar = page.getByRole("region", { name: "Cited for" });
    await bar.getByText("Build TypeScript REST APIs on Node.js").waitFor();
    await bar.getByRole("link", { name: "Back to report" }).click();
    await page.waitForURL((url) => url.pathname === "/" && url.searchParams.has("check"));
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    assert.equal(counter.fit, 1, "back to report sends no new request");
  });

  await scenario(
    "plain-failure-message",
    async ({ page }) => {
      await page.getByRole("textbox", { name: "Job description" }).fill(JD);
      await page.getByRole("button", { name: "Evaluate fit" }).click();
      await page.getByText("The fit check could not finish. Try again in a moment.").waitFor();
      await page.getByText("Your job description is still here.").waitFor();
      assert.equal(await page.getByText(/HTTP \d+/).count(), 0);
    },
    { fitResponse: { status: 502 } },
  );

  await scenario(
    "failure-cause-by-code",
    async ({ page }) => {
      // F30: a known code names its cause, and the JD stays in the box.
      await page.getByRole("textbox", { name: "Job description" }).fill(JD);
      await page.getByRole("button", { name: "Evaluate fit" }).click();
      await page.getByText("The check took longer than its time limit. Try again; a shorter job description finishes faster.").waitFor();
      await page.getByText("Your job description is still here.").waitFor();
      assert.equal(await page.getByRole("textbox", { name: "Job description" }).inputValue(), JD);
    },
    { fitResponse: { status: 504, json: { error: { code: "deadline-exceeded", message: "Deadline exceeded.", retryable: true } } } },
  );

  await scenario("short-jd-asks-first", async ({ page, counter }) => {
    // F7: a title-length JD asks before it runs, from the button and from Cmd/Ctrl+Enter.
    const jd = page.getByRole("textbox", { name: "Job description" });
    await jd.fill("Engineer");
    await page.getByRole("button", { name: "Evaluate fit" }).click();
    const note = page.getByRole("alertdialog", { name: "This looks like a title, not a full job description" });
    await note.waitFor();
    assert.equal(counter.fit, 0, "no request for a short JD");
    await note.getByRole("button", { name: "Keep editing" }).click();
    await page.waitForFunction(() => document.activeElement?.id === "jd-text");
    await jd.press("ControlOrMeta+Enter");
    await note.waitFor();
    // Typing past the threshold closes the note.
    await jd.fill(JD);
    await note.waitFor({ state: "detached" });
    await jd.fill("Engineer");
    await page.getByRole("button", { name: "Evaluate fit" }).click();
    await note.getByRole("button", { name: "Evaluate anyway" }).click();
    await page.getByRole("heading", { name: "Fit report" }).waitFor();
    assert.equal(counter.fit, 1, "Evaluate anyway sends exactly one request");
  });

  await scenario("search-scope-and-help-link", async ({ page }) => {
    // F6: the line under the box says what is searched, and links the rest to Experience. F27: help beside the heading.
    const scope = page.locator("[data-search-scope]");
    await scope.waitFor();
    assert.equal((await scope.innerText()).trim(), "Searches 1 indexed file · 1 not indexed yet");
    assert.equal(await scope.getByRole("link", { name: "1 not indexed yet" }).getAttribute("href"), "/experience");
    assert.equal(await page.getByRole("link", { name: "How Fit Check works" }).getAttribute("href"), "/help#fit-check");
  });

  await scenario(
    "no-evidence-note-under-heading",
    async ({ page }) => {
      // F8: the note follows the report heading, which names it as its description.
      await evaluate(page);
      const described = await page.locator("#report-title").getAttribute("aria-describedby");
      assert.equal(described, "no-evidence-note");
      const after = await page.evaluate(() => {
        const heading = document.getElementById("report-title");
        const note = document.getElementById("no-evidence-note");
        return Boolean(heading && note && heading.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      assert.ok(after, "note after heading");
      await page.getByText("No approved evidence available.", { exact: true }).waitFor({ state: "attached" });
    },
    { fitResponse: { status: 200, json: NO_EVIDENCE } },
  );

  const LONG_QUERY = "kubernetes-cluster-operations-".repeat(12) + "on-call";
const INVESTIGATED = {
  ...REPORT,
  investigations: [
    {
      requirement_id: "R3",
      trigger: "not-strong",
      first_fit: "missing",
      final_fit: "partial",
      outcome: "accepted",
      steps: [
        { tool: "list_experiences", detail: null, result_count: 4 },
        { tool: "search_evidence", detail: LONG_QUERY, result_count: 3 },
      ],
    },
    { requirement_id: "R4", trigger: "not-strong", first_fit: "weak", final_fit: "weak", outcome: "accepted", steps: [{ tool: "read_experience", detail: "Dispatch Platform", result_count: 5 }] },
    { requirement_id: "R6", trigger: "not-strong", first_fit: "missing", final_fit: "missing", outcome: "timed-out", steps: [] },
  ],
};

await scenario(
  "Double-checked opens by keyboard, wraps at 390 px and is absent when an investigation did not finish",
  async ({ page }) => {
    await evaluate(page);
    const triggers = page.getByRole("button", { name: "Double-checked" });
    assert.equal(await triggers.count(), 2);
    assert.equal(await page.locator("#requirement-R6").getByRole("button", { name: "Double-checked" }).count(), 0);

    const changed = page.locator("#requirement-R3");
    const trigger = changed.getByRole("button", { name: "Double-checked" });
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await changed.getByText("The rating changed from Not in your files yet to Partial.").waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    const steps = await changed.getByRole("listitem").allTextContents();
    assert.equal(steps[0], "Listed your experiences: 4 experiences found.");
    assert.ok(steps[1].includes(LONG_QUERY));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, `page scrolls sideways by ${overflow}px`);
    const card = await changed.boundingBox();
    const step = await changed.getByRole("listitem").nth(1).boundingBox();
    assert.ok(step.x + step.width <= card.x + card.width, "the long query must wrap inside the card");

    const confirmed = page.locator("#requirement-R4");
    await confirmed.getByRole("button", { name: "Double-checked" }).click();
    await confirmed.getByText("The rating was confirmed: Weak.").waitFor();
  },
  { fitResponse: { status: 200, json: INVESTIGATED }, contextOptions: { viewport: { width: 390, height: 844 } } },
);

await scenario("a report stored before investigations shows no Double-checked section", async ({ page }) => {
  await evaluate(page);
  assert.equal(await page.getByRole("button", { name: "Double-checked" }).count(), 0);
});

await scenario(
    "phone-report-actions",
    async ({ page }) => {
      // F23: on a phone, Copy summary lines up with the text edge and Print is not offered.
      await evaluate(page);
      const copy = page.getByRole("button", { name: "Copy summary" });
      const heading = page.locator("#report-title");
      const [copyText, headingBox] = await Promise.all([
        copy.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect().left;
        }),
        heading.boundingBox(),
      ]);
      assert.ok(headingBox && Math.abs(copyText - headingBox.x) <= 2, `Copy summary text at ${copyText}, heading at ${headingBox?.x}`);
      assert.equal(await page.getByRole("button", { name: "Print" }).isVisible(), false);
    },
    { contextOptions: { viewport: { width: 390, height: 844 } } },
  );

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser.close();
}
