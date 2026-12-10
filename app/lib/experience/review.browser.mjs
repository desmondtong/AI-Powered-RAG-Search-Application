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
const TEXTS = ["Atlas Pipeline", "Built the Atlas ingestion pipeline in Python.", "Mentored two engineers on the team.", "Contact: example@example.com", "Skills"];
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

function detail(draftVersion, draft) {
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
    latest_extraction: { id: "x1", blocks: BLOCKS, warnings: [] },
    latest_revision: {
      id: "r1",
      status: "draft",
      draft_version: draftVersion,
      draft_json: { canonical_revision: { ...draft, revision: { ...draft.revision, draft_version: draftVersion } }, parsing_checkpoints: [], source_warnings: [], omitted_block_coverage: coverage(draft) },
    },
    approved_versions: [],
  };
}

async function scenario(name, body, { fromList = false } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const unexpected = [];
  const pageErrors = [];
  const patches = [];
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
    if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [detail(version, draft).source] } });
    if (url.pathname === `/api/experiences/${SOURCE_ID}` && request.method() === "GET") return route.fulfill({ json: detail(version, draft) });
    if (url.pathname === `/api/experiences/${SOURCE_ID}/draft` && request.method() === "PATCH") {
      const body = request.postDataJSON();
      patches.push(body);
      draft = body.draft;
      version += 1;
      return route.fulfill({ json: { revision_id: "r1", draft_version: version, next_action: "review" } });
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
    await page.getByRole("heading", { name: "Before you can approve" }).waitFor();
    const details = (await body({ page, patches })) ?? {};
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

try {
  await scenario("block-states-and-gate", async ({ page }) => {
    assert.equal(await blockState(page, 4), "structural");
    assert.match(await block(page, 4).innerText(), /structural/);
    assert.equal(await blockState(page, 2), "unassigned");
    assert.equal(await blockState(page, 3), "unassigned");
    assert.equal(await blockState(page, 1), null, "a cited block carries no state");
    await page.getByText("b3 is unassigned: add it to an experience or exclude it").waitFor();
    await page.getByText("b4 is unassigned: add it to an experience or exclude it").waitFor();
    assert.equal(await page.getByRole("checkbox").count(), 0, "no checkbox dismisses unassigned blocks");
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
    await page.getByRole("button", { name: "Exclude b4" }).click();
    assert.equal(await blockState(page, 3), "excluded");
    await page.getByText("Unsaved changes").waitFor();
    assert.equal(await approveButton(page).innerText(), "Approve · 1 item left");
    await page.getByRole("button", { name: "Undo exclusion for b4" }).click();
    assert.equal(await blockState(page, 3), "unassigned");
    assert.equal(await approveButton(page).innerText(), "Approve · 2 items left");
  });

  await scenario("add-to-dismiss-and-rescue", async ({ page, patches }) => {
    const addTo = page.getByRole("button", { name: "Add to … b3" });
    await addTo.click();
    const dialog = page.getByRole("dialog", { name: "Add b3 to an experience" });
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await blockState(page, 2), "unassigned", "dismissing leaves the draft unchanged");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Add to …", "focus returns to the block's action");

    await addTo.click();
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("radio", { name: /Atlas Pipeline/ }).isChecked(), true, "the nearest cited block's experience is suggested");
    await dialog.getByLabel("Kind").selectOption("contribution");
    await dialog.getByLabel("Attribution").selectOption("team");
    await dialog.getByLabel("Activity status").selectOption("completed");
    await dialog.getByRole("button", { name: "Add evidence" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await blockState(page, 2), null, "the rescued block is now cited");
    await page.getByText(/Atlas Pipeline/).first().waitFor();
    assert.match(await page.getByRole("button", { name: /^Atlas Pipeline Project/ }).innerText(), /2 evidence/);

    // Rail: choose a newer kind and edit skills on the rescued item.
    const kinds = page.getByLabel("Kind");
    await kinds.nth(1).selectOption("reflection");
    await page.getByRole("button", { name: /^Skills: None listed\. Edit$/ }).click();
    await page.getByRole("textbox", { name: "Skills" }).fill("mentoring, code review");
    await page.keyboard.press("Enter");

    await page.getByRole("button", { name: "Exclude b4" }).click();
    assert.equal(await approveButton(page).innerText(), "Save & approve", "the gate clears once every block is resolved");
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

  await scenario("structural-block-rescued", async ({ page }) => {
    await page.getByRole("button", { name: "Add to … b5" }).click();
    const dialog = page.getByRole("dialog", { name: "Add b5 to an experience" });
    await dialog.getByRole("radio", { name: /Education/ }).check();
    await dialog.getByRole("button", { name: "Add evidence" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await blockState(page, 4), null, "the structural disposition is removed");
    assert.match(await page.locator("body").innerText(), /Untitled education\s*Education · 1 evidence/);
  });

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser.close();
}
