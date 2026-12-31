// Browser checks for reviewing a draft: structural and excluded blocks, per-block "Add to …" and "Exclude", the
// per-block approval gate, editable skills and the newer kinds and types. Run against a loopback Next preview.
// Every API request is intercepted; unexpected APIs and external requests are blocked.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Loopback preview required");
const browser = await chromium.launch({ headless: true });
const reports = [];

const SOURCE_ID = "review-fixture";
const TEXTS = ["Atlas Pipeline", "Built the Atlas ingestion pipeline in Python.", "Mentored two engineers on the team. Ran weekly code reviews.", "Contact: example@example.com", "Skills"];
let offset = 0;
const BLOCKS = TEXTS.map((text, order) => {
  const block = { block_id: `block-000${order + 1}`, order, text, text_start: offset, text_end: offset + text.length };
  offset += text.length + 2;
  return block;
});
const whole = (index) => ({ block_id: BLOCKS[index].block_id, start: 0, end: BLOCKS[index].text.length });

function canonical() {
  const sbs = (value = null, refs = []) => ({ value, source_refs: refs });
  return {
    schema_version: "2",
    source: { source_id: SOURCE_ID, original_file_name: "Synthetic review fixture.docx", original_file_type: "docx", byte_sha256: "h" },
    extraction: { extraction_snapshot_id: "x1", text_sha256: "t", parser_version: "p", normalization_version: "n" },
    revision: { revision_id: "r1", status: "draft", draft_version: 1, approved_content_hash: null, model_version: "m", prompt_version: "p" },
    experiences: [
      {
        logical_id: "atlas",
        type: "project",
        title: sbs("Atlas Pipeline", [whole(0)]),
        organization: sbs(),
        role: sbs(),
        period: { start: sbs(), end: sbs(), precision: "unknown" },
        technologies: { value: [], source_refs: [] },
        context_refs: [],
        evidence_items: [
          { logical_id: "atlas_ev_1", kind: "contribution", summary: "Built the ingestion pipeline.", source_refs: [whole(1)], skills: ["Python"], attribution: "individual", activity_status: "completed" },
        ],
      },
      {
        logical_id: "degree",
        type: "education",
        title: sbs(),
        organization: sbs(),
        role: sbs(),
        period: { start: sbs(), end: sbs(), precision: "unknown" },
        technologies: { value: [], source_refs: [] },
        context_refs: [],
        evidence_items: [],
      },
    ],
    block_dispositions: [{ block_id: BLOCKS[4].block_id, disposition: "structural", reason: "heading" }],
    review_acknowledgements: { warnings: false, unassigned_blocks: false },
  };
}

/** The server's coverage report for a draft: cited blocks, disposed blocks and the rest. */
function coverage(draft) {
  const cited = new Set(
    draft.experiences.flatMap((experience) => [
      ...experience.title.source_refs,
      ...experience.evidence_items.flatMap((item) => item.source_refs),
    ]).map((span) => span.block_id),
  );
  const disposed = new Map((draft.block_dispositions ?? []).map((entry) => [entry.block_id, entry.disposition]));
  const ids = BLOCKS.map((entry) => entry.block_id).filter((id) => !cited.has(id));
  return {
    totalBlocks: BLOCKS.length,
    referencedBlocks: cited.size,
    unreferencedBlocks: ids.filter((id) => !disposed.has(id)),
    structuralBlocks: ids.filter((id) => disposed.get(id) === "structural"),
    excludedBlocks: ids.filter((id) => disposed.get(id) === "excluded"),
  };
}

function detail(draftVersion, draft, warnings = []) {
  return {
    source: {
      id: SOURCE_ID,
      file_name: "Synthetic review fixture.docx",
      status: "draft",
      latest_extraction_id: "x1",
      latest_draft_revision_id: "r1",
      latest_approved_revision_id: null,
      active_revision_id: null,
      active_version_number: null,
      latest_approved_version_number: null,
      actions: ["review", "approve"],
      failure: null,
      cleanup_error: null,
    },
    latest_extraction: { id: "x1", blocks: BLOCKS, warnings },
    latest_revision: {
      id: "r1",
      status: "draft",
      draft_version: draftVersion,
      draft_json: { canonical_revision: { ...draft, revision: { ...draft.revision, draft_version: draftVersion } }, parsing_checkpoints: [], source_warnings: [], omitted_block_coverage: coverage(draft) },
    },
    approved_versions: [],
  };
}

async function scenario(name, body, { fromList = false, warnings = [], rejectPatch = null, contextOptions = {} } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", ...contextOptions });
  const unexpected = [];
  const pageErrors = [];
  const patches = [];
  const approvals = [];
  let draft = canonical();
  let version = 1;
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin) {
      unexpected.push(request.url());
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/resume-tailor" && request.method() === "GET") return route.fulfill({ json: { enabled: false } });
    if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
    if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [detail(version, draft).source] } });
    if (url.pathname === `/api/experiences/${SOURCE_ID}` && request.method() === "GET") return route.fulfill({ json: detail(version, draft, warnings) });
    if (url.pathname === `/api/experiences/${SOURCE_ID}/draft` && request.method() === "PATCH") {
      const body = request.postDataJSON();
      patches.push(body);
      const rejection = rejectPatch?.(body.draft);
      if (rejection) {
        return route.fulfill({ status: 422, json: { error: { code: "draft-invalid", message: "Draft is invalid.", details: { field_errors: rejection } } } });
      }
      draft = body.draft;
      version += 1;
      return route.fulfill({ json: { revision_id: "r1", draft_version: version, next_action: "review" } });
    }
    if (url.pathname === `/api/experiences/${SOURCE_ID}/approve` && request.method() === "POST") {
      // Count the request; answer stale so the page stays in review.
      approvals.push(request.postDataJSON());
      return route.fulfill({ status: 409, json: { error: { code: "approval-candidate-stale", message: "Stale." } } });
    }
    unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(`${name}: ${error.message}`));
  try {
    if (fromList) {
      // The list row's review action opens the workspace in one click.
      await page.goto(new URL("/experience", base).href);
      await page.getByRole("link", { name: "Start review" }).click();
    } else {
      await page.goto(new URL(`/experience/${SOURCE_ID}`, base).href);
      await page.getByRole("button", { name: "Start review" }).click();
    }
    // Narrow screens keep the checklist in its own tab, so wait for the gate to exist rather than be visible.
    await page.locator("#approval-gate-title").waitFor({ state: "attached" });
    const details = (await body({ page, patches, approvals })) ?? {};
    assert.deepEqual(pageErrors, [], `${name}: page errors`);
    assert.deepEqual(unexpected, [], `${name}: no real or unmocked request may escape`);
    reports.push({ scenario: name, status: "PASS", ...details });
  } finally {
    await context.close();
  }
}

const block = (page, index) => page.locator(`[data-block-id="${BLOCKS[index].block_id}"]`).first();
const approveButton = (page) => page.getByRole("button", { name: /^(Approve|Save & approve)/ });
const blockState = (page, index) => block(page, index).getAttribute("data-block-state");
const rail = (page) => page.locator("#review-panel-experiences");
const gatePanel = (page) => page.locator("#review-panel-checklist");
const checkedBox = (page, title) => page.getByRole("checkbox", { name: `Checked against source: ${title}` });
/** Elements inside `selector` that scroll on their own (F2, F3). */
const ownScrollers = (page, selector) =>
  page.evaluate((root) => {
    const scope = document.querySelector(root);
    if (!scope) return ["missing"];
    return [scope, ...scope.querySelectorAll("*")]
      .filter((element) => /(auto|scroll)/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + 1)
      .map((element) => element.id || element.className.slice(0, 60));
  }, selector);
/** Visible elements styled as the primary button. */
const visiblePrimaries = (page) =>
  page.evaluate(() => [...document.querySelectorAll("button, a")].filter((el) => el.className.includes("bg-cobalt text-on-cobalt") && el.checkVisibility()).map((el) => el.textContent?.trim()));

try {
  await scenario("block-states-and-gate", async ({ page }) => {
    assert.equal(await blockState(page, 4), "structural");
    assert.match(await block(page, 4).innerText(), /Heading or layout/);
    assert.equal(await blockState(page, 2), "unassigned");
    assert.equal(await blockState(page, 3), "unassigned");
    assert.equal(await blockState(page, 1), null, "a cited block carries no state");
    // F3: one grouped line with a link per paragraph, no checkbox to dismiss them, and no scroll inside the gate.
    const gate = gatePanel(page);
    await gate.getByText("2 paragraphs not used yet", { exact: true }).waitFor();
    assert.deepEqual(await gate.getByRole("list", { name: "2 paragraphs not used yet" }).getByRole("button").allInnerTexts(), ["Paragraph 3", "Paragraph 4"]);
    assert.equal(await gate.getByRole("checkbox").count(), 0, "no checkbox dismisses unassigned blocks");
    assert.deepEqual(await ownScrollers(page, "#review-panel-checklist"), [], "the gate never scrolls inside itself");
    assert.equal(await gate.getByRole("button", { name: /^Approve/ }).count(), 0, "the gate has no Approve of its own (F2)");
    assert.equal(await approveButton(page).innerText(), "Approve · 2 items left");
    assert.match(await page.getByRole("button", { name: /^Atlas Pipeline Project/ }).innerText(), /Project · 1 evidence/);
    assert.match(await page.locator("body").innerText(), /Untitled education\s*Education · 0 evidence/);
  });

  await scenario(
    "list-to-rail",
    async ({ page }) => {
      assert.match(page.url(), /\/experience\/review-fixture\?review=1$/);
      assert.equal(await approveButton(page).count(), 1, "the rail and its gate are open");
    },
    { fromList: true },
  );

  await scenario("exclude-and-undo", async ({ page }) => {
    await page.getByRole("button", { name: "Exclude Paragraph 4" }).click();
    assert.equal(await blockState(page, 3), "excluded");
    await page.getByText("Unsaved changes").waitFor();
    // Re-critique F1: on desktop the save state and Save draft stay in view after the review scrolls.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const bar = await page.locator("[data-compact-header]").boundingBox();
    assert.ok(bar && bar.y >= 0 && bar.y < 120, `compact bar stays at the top: ${JSON.stringify(bar)}`);
    assert.ok(await page.locator("[data-compact-header]").getByText("Unsaved changes").isVisible(), "save state visible while scrolled");
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.equal(await approveButton(page).innerText(), "Approve · 1 item left");
    await page.getByRole("button", { name: "Undo exclusion for Paragraph 4" }).click();
    assert.equal(await blockState(page, 3), "unassigned");
    assert.equal(await approveButton(page).innerText(), "Approve · 2 items left");
  });

  await scenario("approve-asks-while-unchecked", async ({ page, patches, approvals }) => {
    await page.getByRole("button", { name: "Exclude Paragraph 3" }).click();
    await page.getByRole("button", { name: "Exclude Paragraph 4" }).click();
    const gate = page.locator("#review-panel-checklist");
    // Re-critique F3: one headline says nothing blocks and what is left to check; no pill or tally repeats it.
    await gate.getByText("Nothing blocks approval · 2 experiences not checked yet", { exact: true }).waitFor();
    assert.equal(await gate.getByText(/^Ready to approve/).count(), 0);
    assert.equal(await gate.getByText(/ to check$| checked$/).count(), 0, "no second status line");
    const barClass = await gate.getByRole("progressbar").locator("div").getAttribute("class");
    assert.doesNotMatch(barClass, /bg-green/, "the bar is not green before anything is checked");
    await page.mouse.wheel(0, 3000);
    await approveButton(page).click();
    const confirm = page.getByRole("alertdialog", { name: "Approve without checking 2 experiences?" });
    await confirm.waitFor();
    // From the sticky header, the gate's confirmation is brought into view.
    await page.waitForFunction(() => {
      const box = document.querySelector("[data-gate-confirm]")?.getBoundingClientRect();
      return Boolean(box && box.top >= 0 && box.bottom <= window.innerHeight);
    });
    assert.equal(approvals.length, 0, "nothing is approved before the confirmation");
    await confirm.getByRole("button", { name: "Keep reviewing" }).click();
    await confirm.waitFor({ state: "detached" });
    // "Keep reviewing" opened the first unchecked experience.
    await page.waitForFunction(() => document.activeElement?.id?.startsWith("experience-"));
    await checkedBox(page, "Atlas Pipeline").check();
    await checkedBox(page, "Untitled education").check();
    await gate.getByText("Ready to approve · every experience checked", { exact: true }).waitFor();
    assert.match(await gate.getByRole("progressbar").locator("div").getAttribute("class"), /bg-green/);
    await approveButton(page).click();
    await page.waitForFunction(() => document.body.innerText.includes("Reload draft"));
    assert.equal(patches.length, 1, "save & approve saved first");
    assert.equal(approvals.length, 1, "with every experience checked, Approve sends at once");
  });

  await scenario("keyboard-shortcuts-skip-links-and-one-highlight-stop", async ({ page, patches, approvals }) => {
    // F15: highlights are one tab stop; arrows move between them. A second highlight first.
    await page.getByRole("button", { name: "Add to … Paragraph 3" }).click();
    await page.getByRole("dialog", { name: "Add Paragraph 3 to an experience" }).getByRole("button", { name: "Add evidence" }).click();
    const marks = page.locator("mark[role=button]");
    const markCount = await marks.count();
    assert.ok(markCount >= 2, `fixture has ${markCount} highlights`);
    assert.equal(await page.locator("mark[role=button][tabindex='0']").count(), 1, "one highlight in the tab order");
    await page.locator("mark[role=button][tabindex='0']").focus();
    const first = await page.evaluate(() => document.activeElement?.getAttribute("data-mark-id"));
    await page.keyboard.press("ArrowDown");
    const second = await page.evaluate(() => document.activeElement?.getAttribute("data-mark-id"));
    assert.notEqual(second, first, "ArrowDown moves to the next highlight");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), "BUTTON");
    assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest("mark"))), false, "Tab leaves the highlights");

    // Skip links come first and land in the rail and the checklist.
    await page.locator("body").focus();
    await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
    const skip = page.getByRole("link", { name: "Skip to checklist" });
    await skip.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => Boolean(document.activeElement?.closest("#review-panel-checklist")));

    // Cmd/Ctrl+S saves through the existing endpoint.
    await page.getByRole("button", { name: "Exclude Paragraph 4" }).click();
    await page.getByText("Unsaved changes").waitFor();
    await page.keyboard.press("ControlOrMeta+s");
    await page.getByText("Draft saved.").waitFor();
    assert.equal(patches.length, 1);

    // Tab stops from the top of the page to Approve stay well below 90.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    let stops = 0;
    for (; stops < 150; stops += 1) {
      await page.keyboard.press("Tab");
      const onApprove = await page.evaluate(() => /^(Save & approve|Approve)$/.test(document.activeElement?.textContent?.trim() ?? "") && !document.activeElement?.closest("[data-approve-bar]"));
      if (onApprove) break;
    }
    assert.ok(stops < 90, `${stops} tab stops to Approve`);

    // Cmd/Ctrl+Enter approves through the same confirmation; pressing it again does not confirm (re-critique F4).
    await page.keyboard.press("ControlOrMeta+Enter");
    const confirm = page.getByRole("alertdialog", { name: /^Approve without checking/ });
    await confirm.waitFor();
    assert.equal(approvals.length, 0);
    await page.keyboard.press("ControlOrMeta+Enter");
    await page.waitForTimeout(300);
    assert.equal(approvals.length, 0, "a repeated shortcut leaves the confirmation open");
    await confirm.waitFor();
    await confirm.getByRole("button", { name: "Approve anyway" }).click();
    await page.waitForFunction(() => document.body.innerText.includes("Reload draft"));
    assert.equal(approvals.length, 1);
    return { tabStops: stops + 1 };
  });

  await scenario("choose-passage-by-keyboard", async ({ page, patches }) => {
    // F3: attach a sentence without a pointer.
    // F20: one "Add passage" menu offers "Select in document" and "Choose from list".
    await page.locator("#evidence-0-0").getByRole("button", { name: /^Edit evidence/ }).click();
    // Edit moves focus to the item's first field; wait for that before moving focus on.
    await page.waitForFunction(() => document.activeElement?.tagName === "SELECT" && document.activeElement.closest("#evidence-0-0"));
    const trigger = page.locator("#evidence-0-0").getByRole("button", { name: "Add passage" });
    const chooseFromList = async () => {
      await trigger.focus();
      await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Add passage");
      await page.keyboard.press("Enter");
      const item = page.getByRole("menuitem", { name: "Choose from list" });
      await item.waitFor();
      assert.equal(await page.getByRole("menuitem", { name: "Select in document" }).count(), 1);
      await item.focus();
      await page.keyboard.press("Enter");
    };
    await chooseFromList();
    const dialog = page.getByRole("dialog", { name: "Choose a source passage" });
    await dialog.waitFor();
    await page.waitForFunction(() => Boolean(document.activeElement?.closest('[role="tree"]')), null, { timeout: 3000 });
    const active = () => dialog.locator('[role="treeitem"][aria-selected="true"]').getAttribute("aria-label");
    assert.match(await active(), /^Paragraph 2: Built the Atlas/, "opens on the paragraph the item already cites");
    await page.keyboard.press("ArrowDown");
    assert.match(await active(), /^Paragraph 3: Mentored/);
    await page.keyboard.press("ArrowRight");
    await dialog.getByRole("treeitem", { name: /^Sentence 2: / }).waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    assert.equal(await active(), "Sentence 2: Ran weekly code reviews.");
    await page.keyboard.press("Enter");
    await dialog.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Add passage", null, { timeout: 3000 });
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.getByText("Draft saved.").waitFor();
    const text = BLOCKS[2].text;
    const start = text.indexOf("Ran weekly");
    assert.deepEqual(patches.at(-1).draft.experiences[0].evidence_items[0].source_refs.at(-1), { block_id: BLOCKS[2].block_id, start, end: text.length });

    // Escape closes with nothing attached.
    await chooseFromList();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await page.getByText("Unsaved changes").count(), 0, "cancelling leaves the draft unchanged");
  });

  await scenario("add-to-dismiss-and-rescue", async ({ page, patches }) => {
    const addTo = page.getByRole("button", { name: "Add to … Paragraph 3" });
    await addTo.click();
    const dialog = page.getByRole("dialog", { name: "Add Paragraph 3 to an experience" });
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await blockState(page, 2), "unassigned", "dismissing leaves the draft unchanged");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Add to …", "focus returns to the block's action");

    await addTo.click();
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("radio", { name: /Atlas Pipeline/ }).isChecked(), true, "the nearest cited block's experience is suggested");
    await dialog.getByLabel(/^Type/).selectOption("contribution");
    await dialog.getByLabel(/^Whose work/).selectOption("team");
    await dialog.getByLabel(/^Status/).selectOption("completed");
    await dialog.getByRole("button", { name: "Add evidence" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await blockState(page, 2), null, "the rescued block is now cited");
    await page.getByText(/Atlas Pipeline/).first().waitFor();
    assert.match(await page.getByRole("button", { name: /^Atlas Pipeline Project/ }).innerText(), /2 evidence/);

    // Rail: choose a newer kind and edit skills on the rescued item.
    const rescued = page.locator("#evidence-0-1");
    await rescued.getByRole("button", { name: /^Edit evidence/ }).click();
    await rescued.getByLabel(/^Type/).selectOption("reflection");
    await rescued.getByRole("button", { name: /^Skills: None listed\. Edit$/ }).click();
    await page.getByRole("textbox", { name: "Skills" }).fill("mentoring, code review");
    await page.keyboard.press("Enter");

    await page.getByRole("button", { name: "Exclude Paragraph 4" }).click();
    assert.equal(await approveButton(page).innerText(), "Save & approve", "the gate clears once every block is resolved");
    await page.getByText(/^Nothing blocks approval/).first().waitFor();
    assert.doesNotMatch(await page.locator("#review-panel-checklist").innerText(), /Everything is checked/);
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.getByText("Draft saved.").waitFor();
    const saved = patches.at(-1).draft;
    const added = saved.experiences[0].evidence_items[1];
    assert.deepEqual(added.source_refs, [whole(2)]);
    assert.equal(added.kind, "reflection");
    assert.equal(added.attribution, "team");
    assert.deepEqual(added.skills, ["mentoring", "code review"]);
    assert.deepEqual(saved.block_dispositions.map((entry) => [entry.block_id, entry.disposition]), [
      [BLOCKS[4].block_id, "structural"],
      [BLOCKS[3].block_id, "excluded"],
    ]);
    return { patches: patches.length };
  });

  await scenario("selection-starts-first-item-in-empty-experience", async ({ page, patches }) => {
    // An experience with no evidence can only get its first passage by starting a new item from a selection.
    const sentence = "Mentored two engineers on the team.";
    await page.evaluate((length) => {
      const text = document.querySelector('[data-block-text][data-block-id="block-0003"]')?.firstChild;
      const node = text?.nodeType === Node.TEXT_NODE ? text : text?.firstChild;
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, length);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }, sentence.length);
    await page.getByRole("button", { name: "Attach selection" }).click();
    const dialog = page.getByRole("dialog", { name: "Attach text from Paragraph 3" });
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("radio", { name: /Built the ingestion pipeline/ }).isChecked(), true, "an existing item stays the default");
    assert.equal(await dialog.getByLabel(/^Type/).count(), 0, "no kind choice while an existing item is chosen");
    const newItems = dialog.getByRole("group", { name: "Or start a new evidence item in" });
    assert.equal(await newItems.getByRole("radio").count(), 2, "every experience is offered");
    await newItems.getByRole("radio", { name: /Education$/ }).check();
    await dialog.getByLabel(/^Type/).selectOption("outcome");
    await dialog.getByRole("button", { name: "Add passage" }).click();
    await dialog.waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Save draft" }).click();
    await page.getByText("Draft saved.").waitFor();
    const saved = patches.at(-1).draft;
    assert.equal(saved.experiences[0].evidence_items.length, 1, "the existing item is untouched");
    assert.equal(saved.experiences[1].evidence_items.length, 1);
    const added = saved.experiences[1].evidence_items[0];
    assert.deepEqual(added.source_refs, [{ block_id: BLOCKS[2].block_id, start: 0, end: sentence.length }]);
    assert.equal(added.kind, "outcome");
    assert.equal(added.summary, sentence);
    assert.equal(added.attribution, "unspecified");
    assert.equal(added.activity_status, "unspecified");
    return { patches: patches.length };
  });

  await scenario("structural-block-offers-exclude-only", async ({ page }) => {
    // F19: a heading or layout block is not evidence; it can be excluded but not added to an experience.
    assert.equal(await block(page, 4).getByRole("button", { name: /^Add to/ }).count(), 0);
    await page.getByRole("button", { name: "Exclude Paragraph 5" }).click();
    assert.equal(await blockState(page, 4), "excluded");
  });

  await scenario("plain-vocabulary-and-read-only-items", async ({ page }) => {
    // F12: no pipeline words in review: no "b3" labels and no "span".
    const text = await page.locator("main").innerText();
    assert.doesNotMatch(text, /\bb\d+\b/, "no bN labels");
    assert.doesNotMatch(text, /\bspans?\b/i, "no 'span' wording");
    assert.match(text, /Heading or layout/);
    assert.equal(await page.getByRole("menuitem", { name: /JSON/ }).count(), 0);
    // F13 and F14: an expanded card's items read as text with labelled pills and one Edit each.
    const item = page.locator("#evidence-0-0");
    assert.match(await item.innerText(), /Type\s*Contribution[\s\S]*Whose work\s*Solo[\s\S]*Status\s*Finished/);
    assert.equal(await item.locator("select, textarea, input").count(), 0, "no inline editors until Edit");
    assert.equal(await item.getByRole("button", { name: /^Edit evidence/ }).count(), 1);
    await item.getByRole("button", { name: /^Edit evidence/ }).click();
    await page.waitForFunction(() => document.activeElement?.tagName === "SELECT" && document.activeElement.closest("#evidence-0-0"));
    assert.equal(await item.locator("select").count(), 3);
    await item.getByRole("button", { name: "Done" }).click();
    assert.equal(await item.locator("select").count(), 0);
  });

  await scenario("plain-labels-one-primary-and-collapsed-cards", async ({ page }) => {
    const railText = await rail(page).innerText();
    assert.doesNotMatch(railText, /\b(contribution|individual|unspecified|completed|general-experience)\b/, "no raw schema values are visible");
    assert.match(railText, /Contribution/);
    assert.match(railText, /Solo/);
    assert.match(railText, /Finished/);
    assert.deepEqual(await visiblePrimaries(page), [await approveButton(page).innerText()], "Approve is the only primary control");
    // The first card is open, the education card starts collapsed.
    assert.equal(await page.getByRole("button", { name: /^Atlas Pipeline/ }).first().getAttribute("aria-expanded"), "true");
    assert.equal(await page.getByRole("button", { name: /^Untitled education/ }).first().getAttribute("aria-expanded"), "false");
    const controls = await page.locator("main").locator("button, input, select, textarea, a").count();
    assert.ok(controls < 100, `${controls} controls on open`);
    await page.getByRole("button", { name: "Collapse all" }).click();
    assert.equal(await page.getByRole("button", { name: /^Atlas Pipeline/ }).first().getAttribute("aria-expanded"), "false");
    await page.getByRole("button", { name: "Expand all" }).click();
    assert.equal(await page.getByRole("button", { name: /^Untitled education/ }).first().getAttribute("aria-expanded"), "true");
    // F2: the rail scrolls with the page, and Approve stays in view in the sticky header.
    assert.deepEqual(await ownScrollers(page, "#review-panel-experiences"), [], "the rail has no scroll of its own");
    await page.mouse.wheel(0, 3000);
    const box = await approveButton(page).boundingBox();
    const viewport = page.viewportSize();
    assert.ok(box && box.y >= 0 && box.y + box.height <= viewport.height, "Approve stays in view");
    assert.equal(await page.getByRole("link", { name: "How to review" }).getAttribute("href"), "/help#review");
    return { controls };
  });

  await scenario("gate-link-opens-collapsed-card", async ({ page }) => {
    await page.locator("#evidence-0-0").getByRole("button", { name: /^Edit evidence/ }).click();
    await page.getByRole("button", { name: "Remove passage from Paragraph 2" }).click();
    await page.getByRole("button", { name: "Collapse all" }).click();
    await page.getByRole("button", { name: "Go to the first one" }).click();
    await page.waitForFunction(() => document.activeElement?.id === "evidence-0-0");
    assert.equal(await page.getByRole("button", { name: /^Atlas Pipeline/ }).first().getAttribute("aria-expanded"), "true");
  });

  await scenario(
    "warnings-open-before-ticking",
    async ({ page }) => {
      const box = page.getByRole("checkbox", { name: "I've read the 1 extraction warning" });
      assert.equal(await box.isDisabled(), true, "the acknowledgement waits until the warnings are read");
      await page.getByText("Read the 1 warning", { exact: true }).click();
      await page.getByText("Text in block-0003 may be out of order.").waitFor();
      assert.equal(await box.isDisabled(), false);
      await box.check();
      await gatePanel(page).locator("details").getByRole("button", { name: "Paragraph 3", exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.id === "block-block-0003");
      // F21: "Checked against source" is a checkbox; ticks are a tally only and send nothing.
      const before = await approveButton(page).innerText();
      await checkedBox(page, "Atlas Pipeline").check();
      await page.getByText("1 of 2 checked", { exact: true }).first().waitFor();
      assert.equal(await approveButton(page).innerText(), before, "marks never change the gate");
    },
    { warnings: ["Text in block-0003 may be out of order."] },
  );

  await scenario(
    "remove-undo-and-type-change",
    async ({ page, patches }) => {
      await page.getByRole("button", { name: "Collapse all" }).click();
      await page.getByRole("button", { name: "Expand all" }).click();
      // F4: an experience with evidence asks first; removals leave an inline placeholder with its own Undo.
      await page.getByRole("button", { name: "Remove experience: Atlas Pipeline" }).click();
      const confirm = page.getByRole("alertdialog", { name: "Remove Atlas Pipeline and its 1 evidence item?" });
      await confirm.waitFor();
      await confirm.getByRole("button", { name: "Remove" }).click();
      await page.getByRole("button", { name: "Remove experience: Untitled education" }).click();
      await rail(page).getByText("Removed Atlas Pipeline").waitFor();
      await rail(page).getByText("Removed Untitled education").waitFor();
      assert.equal(await page.getByRole("button", { name: /^Undo: Removed/ }).count(), 2, "each removal keeps its own Undo");
      await page.waitForTimeout(5500);
      assert.equal(await page.getByRole("button", { name: /^Undo: Removed/ }).count(), 2, "placeholders outlast a notice");
      await page.getByRole("button", { name: "Undo: Removed Atlas Pipeline" }).click();
      await page.getByRole("button", { name: "Undo: Removed Untitled education" }).click();
      await rail(page).getByText("Untitled education").first().waitFor();
      assert.equal(await page.getByRole("button", { name: /^Undo: Removed/ }).count(), 0);
      const railText = await rail(page).innerText();
      assert.match(railText, /Atlas Pipeline[\s\S]*Untitled education/, `restored in their original order: ${railText}`);
      await rail(page).getByLabel("Type").first().selectOption("education");
      await page.getByRole("button", { name: "Save draft" }).click();
      await rail(page).getByText("Education needs an institution.").waitFor();
      assert.equal(patches.at(-1).draft.experiences[0].type, "education");
      assert.equal(patches.at(-1).draft.experiences.length, 2, "the removed experiences were restored");
      assert.equal(patches.at(-1).draft.experiences[0].logical_id, "atlas");
    },
    {
      rejectPatch: (draft) =>
        draft.experiences[0].type === "education" ? [{ path: "experiences.0.organization", code: "required", message: "Education needs an institution." }] : null,
    },
  );

  await scenario("highlight-reveals-its-card", async ({ page }) => {
    await page.getByRole("button", { name: "Collapse all" }).click();
    // Re-critique F1: a highlight is named by the file's own words and described by its evidence summary.
    const mark = page.getByRole("button", { name: BLOCKS[1].text, exact: true });
    const describedBy = await mark.getAttribute("aria-describedby");
    assert.equal(await page.locator(`[id="${describedBy}"]`).textContent(), "Evidence: Built the ingestion pipeline.");
    assert.equal(await page.locator(`[id="${describedBy}"]`).evaluate((element) => Boolean(element.closest("[data-block-text]"))), false, "outside the block text");
    await mark.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.id === "evidence-0-0");
  });

  await scenario(
    "desktop-review-scrolls-as-one-page",
    async ({ page }) => {
      // F2: at 1440 × 900 the rail has no scroll of its own, Approve stays in the sticky header, one primary.
      assert.deepEqual(await ownScrollers(page, "#review-panel-experiences"), []);
      assert.deepEqual(await ownScrollers(page, "#review-panel-checklist"), []);
      await page.getByRole("button", { name: "Collapse all" }).click();
      await page.getByRole("button", { name: "Expand all" }).click();
      await page.getByRole("button", { name: /^Untitled education/ }).first().scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 3000);
      const box = await approveButton(page).boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= 900, "Approve in view at the last card");
      assert.equal(await approveButton(page).innerText(), "Approve · 2 items left");
      await page.getByRole("button", { name: "Exclude Paragraph 4" }).click();
      assert.equal(await approveButton(page).innerText(), "Approve · 1 item left", "the label tracks the gate");
      assert.equal((await visiblePrimaries(page)).length, 1, "one primary control");
    },
    { contextOptions: { viewport: { width: 1440, height: 900 } } },
  );

  await scenario("exclude-all-remaining-and-undo", async ({ page, patches }) => {
    // F29: one control excludes every remaining paragraph; Undo brings exactly those back.
    const gate = gatePanel(page);
    await gate.getByText("2 paragraphs not used yet", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Exclude all remaining (2)" }).click();
    await gate.getByText("2 paragraphs not used yet", { exact: true }).waitFor({ state: "detached" });
    assert.equal(await blockState(page, 2), "excluded");
    assert.equal(await blockState(page, 3), "excluded");
    assert.equal(await blockState(page, 4), "structural", "other dispositions are untouched");
    assert.equal(await page.getByRole("button", { name: /^Exclude all remaining/ }).count(), 0);
    await page.getByText("Excluded 2 paragraphs.").waitFor();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await gate.getByText("2 paragraphs not used yet", { exact: true }).waitFor();
    assert.equal(await blockState(page, 2), "unassigned");
    assert.equal(await blockState(page, 3), "unassigned");
    assert.equal(patches.length, 0, "a local edit: nothing is sent");
  });

  await scenario("leave-guard-saves-first", async ({ page, patches }) => {
    // F4: "Save and leave" leads as the primary, "Leave without saving" is red text, "Stay" is last and focused.
    await page.getByRole("button", { name: "Exclude Paragraph 4" }).click();
    await page.getByText("Unsaved changes").first().waitFor();
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Experience", exact: true }).click();
    const guard = page.getByRole("alertdialog", { name: "Leave without saving?" });
    await guard.waitFor();
    const buttons = await guard.getByRole("button").evaluateAll((elements) => elements.map((element) => [element.textContent.trim(), element.getAttribute("data-variant")]));
    assert.deepEqual(buttons, [
      ["Save and leave", "primary"],
      ["Leave without saving", "destructive-ghost"],
      ["Stay", "secondary"],
    ]);
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Stay");
    await guard.getByRole("button", { name: "Stay" }).click();
    await guard.waitFor({ state: "detached" });
    assert.equal(patches.length, 0);
  });

  await scenario(
    "phone-tabs-bar-and-hit-areas",
    async ({ page }) => {
      const tab = (name) => page.getByRole("tab", { name: new RegExp(`^${name}`) });
      assert.equal(await tab("Document").getAttribute("aria-selected"), "true");
      // F16: a compact header, and more than three paragraphs visible above the approve bar.
      const header = await page.locator("[data-compact-header]").boundingBox();
      assert.ok(header && header.height <= 64, `compact header is ${header?.height}px`);
      const visibleBlocks = await page.evaluate(() => {
        const barTop = document.querySelector("[data-approve-bar]")?.getBoundingClientRect().top ?? window.innerHeight;
        return [...document.querySelectorAll("#review-panel-document [data-block-state], #review-panel-document [id^='block-']")].filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.top >= 0 && rect.top < barTop - 20;
        }).length;
      });
      assert.ok(visibleBlocks > 3, `${visibleBlocks} paragraphs above the approve bar`);
      const approve = approveButton(page);
      const box = await approve.boundingBox();
      assert.ok(box && box.y + box.height <= 812, "Approve is visible without scrolling");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nothing scrolls sideways");
      await tab("Checklist").click();
      await gatePanel(page).getByRole("button", { name: "Paragraph 3", exact: true }).click();
      assert.equal(await tab("Document").getAttribute("aria-selected"), "true", "a gate link switches to the block's tab");
      // Coarse pointers get at least 44 px hit areas on the small controls.
      const hitAreas = (selectors) =>
        page.evaluate(
          (list) =>
            list.map((selector) => {
              const element = [...document.querySelectorAll(selector)].find((candidate) => candidate.checkVisibility());
              if (!element) return [selector, 0, 0];
              const after = getComputedStyle(element, "::after");
              return [selector, parseFloat(after.width), parseFloat(after.height)];
            }),
          selectors,
        );
      await tab("Experiences").click();
      // F12: "Show source" opens the cited paragraph in place, with the passage marked; the tab does not change.
      const item = page.locator("#evidence-0-0");
      await item.getByRole("button", { name: "Show source" }).click();
      assert.equal(await item.locator("[data-inline-source] mark").innerText(), BLOCKS[1].text);
      assert.equal(await tab("Experiences").getAttribute("aria-selected"), "true");
      await item.getByRole("button", { name: "Hide source" }).click();
      assert.equal(await item.locator("[data-inline-source]").count(), 0);
      const sizes = await hitAreas(["[data-edit-item]", "label.hit-44:has(input[type=checkbox])"]);
      await item.getByRole("button", { name: /^Edit evidence/ }).click();
      sizes.push(...(await hitAreas(['[aria-label^="Remove passage from"]', "label:has(select) > span.hit-44"])));
      await item.getByRole("button", { name: "Add passage" }).click();
      await page.getByRole("menuitem", { name: "Select in document" }).click();
      sizes.push(...(await hitAreas(['[aria-label="Dismiss hint"]'])));
      for (const [selector, width, height] of sizes) assert.ok(width >= 44 && height >= 44, `${selector}: ${width}×${height}`);
      // F4: a notice sits above the approve bar instead of covering Approve.
      await page.keyboard.press("Escape");
      await tab("Experiences").click();
      await page.locator("#evidence-0-0").getByRole("button", { name: /^Edit evidence/ }).click().catch(() => {});
      await page.getByRole("button", { name: /^Remove passage from/ }).first().click();
      const toast = page.getByText("Passage removed.");
      await toast.waitFor();
      const approveBox = await approveButton(page).boundingBox();
      const toastBox = await toast.boundingBox();
      assert.ok(toastBox && approveBox && toastBox.y + toastBox.height <= approveBox.y, `notice ends above Approve: ${JSON.stringify({ toastBox, approveBox })}`);
      // F31: a touch selection in the document shows a floating "Attach to …" bar under it.
      await tab("Document").click();
      await page.evaluate(() => {
        const text = document.querySelector('[data-block-text][data-block-id="block-0003"]')?.firstChild;
        const node = text?.nodeType === Node.TEXT_NODE ? text : text?.firstChild;
        const range = document.createRange();
        range.setStart(node, 0);
        range.setEnd(node, 8);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      });
      const bar = page.getByRole("toolbar", { name: "Selected text" });
      await bar.waitFor();
      await bar.getByRole("button", { name: "Attach to …" }).click();
      await page.getByRole("dialog", { name: "Attach text from Paragraph 3" }).waitFor();
      await page.keyboard.press("Escape");
    },
    { contextOptions: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  );

  {
    // The read-only approved view marks blocks that no experience cites as "not searchable" and counts them.
    const scenarioName = "approved-not-searchable";
    const context = await browser.newContext({ serviceWorkers: "block" });
    const unexpected = [];
    const pageErrors = [];
    const approved = canonical();
    approved.revision = { ...approved.revision, revision_id: "a1", status: "approved" };
    approved.review_acknowledgements = { warnings: true, unassigned_blocks: true };
    const source = {
      id: SOURCE_ID,
      file_name: "Synthetic review fixture.docx",
      status: "indexed",
      latest_extraction_id: "x1",
      latest_draft_revision_id: null,
      latest_approved_revision_id: "a1",
      active_revision_id: "a1",
      active_version_number: 1,
      latest_approved_version_number: 1,
      actions: ["edit-approved"],
      failure: null,
      cleanup_error: null,
    };
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/api/resume-tailor" && request.method() === "GET") return route.fulfill({ json: { enabled: false } });
      if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [source] } });
      if (url.pathname === `/api/experiences/${SOURCE_ID}` && request.method() === "GET") {
        return route.fulfill({
          json: {
            source,
            latest_extraction: { id: "x1", blocks: BLOCKS, warnings: [] },
            latest_revision: { id: "a1", status: "approved", draft_version: 1, draft_json: null },
            approved_versions: [{ revision_id: "a1", version_number: 1, approved_at: "2026-11-11T10:00:00.000Z" }],
          },
        });
      }
      if (url.pathname.endsWith("/revisions/a1/export")) {
        return route.fulfill({
          json: {
            revision: approved,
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
    await page.goto(new URL(`/experience/${SOURCE_ID}`, base).href);
    // Blocks 1 and 2 are cited; 3, 4 and 5 are not.
    await page.getByText("3 paragraphs are not searchable.").waitFor();
    assert.equal(await page.locator('[data-block-state="unsearchable"]').count(), 3);
    // The structural heading keeps its own pill; the other two say "not searchable".
    assert.equal(await page.getByText("not searchable", { exact: true }).count(), 2);
    // Re-critique F2: cited text reads plain with a dotted underline; a source link brings back the full highlight.
    const cited = page.locator('mark[data-evidence-key]').first();
    assert.match((await cited.getAttribute("class")) ?? "", /border-dotted/);
    assert.doesNotMatch((await cited.getAttribute("class")) ?? "", /(^|\s)bg-evidence-wash/, "no resting wash");
    assert.equal(await cited.evaluate((element) => getComputedStyle(element).borderBottomStyle), "dotted");
    // F11: on a phone the approved view opens on Experiences; a source link switches to the Document tab.
    await page.setViewportSize({ width: 390, height: 844 });
    const tab = (name) => page.getByRole("tab", { name });
    assert.equal(await tab("Experiences").getAttribute("aria-selected"), "true");
    const firstCard = await page.locator("#read-panel-experiences li").first().boundingBox();
    assert.ok(firstCard && firstCard.y < 844, "experiences show without scrolling past the document");
    const cardToggle = page.locator("#read-panel-experiences").getByRole("button", { name: /^Atlas Pipeline/ }).first();
    if ((await cardToggle.getAttribute("aria-expanded")) === "false") await cardToggle.click();
    await page.locator("#read-panel-experiences").getByRole("button", { name: /^Source: Paragraph 2/ }).first().click();
    assert.equal(await tab("Document").getAttribute("aria-selected"), "true");
    assert.ok(await page.locator("#read-panel-document").isVisible());
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
    reports.push({ scenario: scenarioName, status: "PASS" });
    await context.close();
  }

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser.close();
}
