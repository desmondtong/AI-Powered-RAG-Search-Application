// Run against a loopback Next preview with dummy credentials. Every API request
// is intercepted; unexpected APIs and external requests are blocked.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Loopback preview required");
const browser = await chromium.launch({ headless: true });
const reports = [];

try {
  for (const scenario of ["newer-approved", "newer-published", "refresh-failure", "lease-conflict"]) {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const posts = [];
    const unexpected = [];
    const pageErrors = [];
    let reads = 0;
    let conflicted = false;
    let refreshFails = scenario === "refresh-failure";
    let published = false;
    // r0 = version 1 (searchable), r1 = version 2 (the candidate this page indexes), r2 = version 3 (approved later).
    const VERSIONS = { r0: 1, r1: 2, r2: 3 };
    const indexedNow = () => published || (conflicted && scenario === "newer-published");
    const summary = () => {
      const latest = conflicted && scenario !== "lease-conflict" ? "r2" : "r1";
      const active = indexedNow() ? "r2" : "r0";
      return {
        id: "retry-fixture",
        file_name: "Synthetic retry fixture.docx",
        status: indexedNow() ? "indexed" : "approved",
        latest_approved_revision_id: latest,
        active_revision_id: active,
        latest_draft_revision_id: null,
        active_version_number: VERSIONS[active],
        latest_approved_version_number: VERSIONS[latest],
        actions: indexedNow() ? [] : ["index"],
        failure: null,
        cleanup_error: null,
      };
    };
    const detail = () => {
      const source = summary();
      const approved = ["r0", "r1", ...(source.latest_approved_revision_id === "r2" ? ["r2"] : [])];
      return {
        source,
        latest_extraction: { id: "x1", blocks: [], warnings: [] },
        latest_revision: { id: source.latest_approved_revision_id, status: source.status, draft_version: 1, draft_json: null },
        approved_versions: approved.map((id) => ({
          revision_id: id,
          version_number: VERSIONS[id],
          approved_at: `2026-11-1${VERSIONS[id]}T10:00:00.000Z`,
        })),
      };
    };
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "GET") {
        // The shared workspace summary (top-bar pill); not counted as a detail refresh.
        return route.fulfill({ json: { sources: [summary()] } });
      }
      if (url.pathname === "/api/experiences/retry-fixture" && request.method() === "GET") {
        reads++;
        return route.fulfill({
          status: conflicted && refreshFails ? 503 : 200,
          json: conflicted && refreshFails ? { error: { message: "Synthetic refresh unavailable" } } : detail(),
        });
      }
      if (url.pathname === "/api/experiences/retry-fixture/index" && request.method() === "POST") {
        posts.push(request.postDataJSON().revision_id);
        if (!conflicted) {
          conflicted = true;
          return route.fulfill({
            status: 409,
            json: { error: {
              code: scenario === "lease-conflict" ? "execution-conflict" : "index-candidate-stale",
              message: scenario === "lease-conflict"
                ? "Another execution owns this lease."
                : "This indexing request is outdated. Refresh and review the latest approved revision before indexing again.",
            } },
          });
        }
        published = true;
        return route.fulfill({ json: { status: "indexed", progress: { total_chunks: 4, prepared_chunks: 4, remaining_chunks: 0 } } });
      }
      if (/^\/api\/experiences\/retry-fixture\/revisions\/[^/]+\/export$/.test(url.pathname) && request.method() === "GET") {
        // Approved and indexed pages show the latest approved revision read-only from its export.
        const revisionId = url.pathname.split("/")[5];
        return route.fulfill({
          json: {
            revision: {
              revision: { revision_id: revisionId, status: "approved", draft_version: 1 },
              experiences: [],
              review_acknowledgements: { warnings: true, unassigned_blocks: true },
            },
            source_blocks: [],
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
    await page.goto(new URL("/experience/retry-fixture", base).href);
    const indexNow = page.getByRole("button", { name: "Index now", exact: true });
    await indexNow.waitFor({ state: "visible" });
    const beforeReads = reads;
    const text = () => page.locator("body").innerText();
    // Revisions are named by version number; no revision ID reaches the main view.
    await page.locator("body").ariaSnapshot();
    assert.match(await text(), /Version 2 approved · not indexed/);
    assert.doesNotMatch(await text(), /\br[012]\b/);
    assert.equal(context.pages().length, 1);
    await indexNow.click();
    await page.getByText(scenario === "lease-conflict" ? "Another execution owns this lease." : "A newer approved version exists.").first().waitFor();
    await page.waitForTimeout(600);
    assert.deepEqual(posts, ["r1"], "Conflict must not retry or retarget automatically");
    assert.equal(reads, beforeReads + 1, "Conflict must refresh once");

    if (scenario === "refresh-failure") {
      assert.equal(await indexNow.isDisabled(), true, "Index actions stay disabled while the refresh fails");
      assert.match(await text(), /The state could not be refreshed: .*Indexing stays stopped until a refresh succeeds\./);
      assert.equal(await page.getByRole("button", { name: "Index version 3", exact: true }).count(), 0);
      refreshFails = false;
      await page.locator("body").ariaSnapshot();
      await page.getByRole("button", { name: "Refresh state", exact: true }).click();
      await page.getByRole("button", { name: "Index version 3", exact: true }).waitFor();
      assert.equal(reads, beforeReads + 2);
      assert.deepEqual(posts, ["r1"], "Manual refresh must not index");
    }
    if (scenario === "newer-approved" || scenario === "refresh-failure") {
      await page.locator("body").ariaSnapshot();
      const snapshot = await text();
      assert.match(snapshot, /Searchable now\s*version 1/i);
      assert.match(snapshot, /Latest approved\s*version 3/i);
      assert.match(snapshot, /Not indexed\s*version 2 \(superseded\)/i);
      assert.match(snapshot, /Version 1 is still the one Fit Check searches\./);
      assert.equal(await page.getByRole("button", { name: "Look at version 3 first", exact: true }).count(), 1);
      await page.getByRole("button", { name: "Index version 3", exact: true }).click();
      // The label is also announced through a visually hidden live region; wait for the visible one.
      await page.getByText("Indexed · version 3", { exact: true }).last().waitFor();
      assert.deepEqual(posts, ["r1", "r2"], "Only an explicit Index version N may target the refreshed candidate");
      // The indexed page has no primary action; the searchable notice is the only shortcut to Fit Check, and the
      // approved revision is shown read-only from the export route.
      await page.getByRole("button", { name: "Try a job description" }).waitFor();
      // This page's own sequence finished, so the "Searchable now" panel offers Fit Check until it is dismissed.
      const panel = page.getByRole("region", { name: "Searchable now" });
      await panel.waitFor();
      assert.equal(await panel.getByRole("link", { name: "Try a job description" }).getAttribute("href"), "/");
      await panel.getByRole("button", { name: "Dismiss" }).click();
      await panel.waitFor({ state: "detached" });
      assert.equal(await page.getByRole("button", { name: /^(Index now|Index version \d+|Continue indexing)$/ }).count(), 0);
      await page.getByText("This version has no experiences.").waitFor();
      // The accepted JSON lives under Technical details at the end of the rail, not in the overflow menu (F12).
      await page.getByRole("button", { name: "More actions for Synthetic retry fixture.docx" }).click();
      await page.getByRole("menu").waitFor();
      assert.equal(await page.getByRole("menuitem", { name: "Inspect accepted JSON" }).count(), 0);
      await page.keyboard.press("Escape");
      await page.getByRole("menu").waitFor({ state: "hidden" });
      await page.getByRole("button", { name: /^Technical details/ }).click();
      await page.getByRole("button", { name: "Show accepted JSON" }).waitFor();
    } else if (scenario === "newer-published") {
      const snapshot = await text();
      assert.match(snapshot, /Searchable now\s*version 3/i);
      assert.match(snapshot, /Latest approved\s*version 3/i);
      assert.equal(await page.getByRole("button", { name: "Index version 3", exact: true }).count(), 0);
      assert.equal(await indexNow.count(), 0);
    } else if (scenario === "lease-conflict") {
      const snapshot = await text();
      assert.match(snapshot, /Indexing stopped/);
      assert.doesNotMatch(snapshot, /A newer approved version exists/);
    }
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
    reports.push({ scenario, status: "PASS", posts, detailReads: reads, externalRequests: unexpected.length });
    await context.close();
  }

  {
    // A failed extraction is stated once, by the inset; the error code sits behind Details with a copy action.
    const scenario = "extract-failed";
    const context = await browser.newContext({ serviceWorkers: "block" });
    const unexpected = [];
    const pageErrors = [];
    const MESSAGE = "The document could not be read. It may be password protected.";
    const source = {
      id: "failed-fixture",
      file_name: "Synthetic failed fixture.pdf",
      status: "failed",
      latest_extraction_id: null,
      latest_draft_revision_id: null,
      latest_approved_revision_id: null,
      active_revision_id: null,
      actions: ["retry"],
      failure: { stage: "extracting", message: MESSAGE, code: "extract-unreadable", recoverable_action: "retry-extract" },
      cleanup_error: null,
      created_at: "2026-11-14T10:00:00.000Z",
      updated_at: "2026-11-14T10:00:00.000Z",
    };
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [source] } });
      if (url.pathname === "/api/experiences/failed-fixture" && request.method() === "GET") {
        return route.fulfill({ json: { source, latest_extraction: null, latest_revision: null, approved_versions: [] } });
      }
      unexpected.push(request.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(new URL("/experience/failed-fixture", base).href);
    const alert = page.getByRole("alert").filter({ hasText: MESSAGE });
    await alert.waitFor();
    const body = await page.locator("main").innerText();
    assert.equal(body.split(MESSAGE).length - 1, 1, "The failure message is stated once");
    assert.doesNotMatch(body, /to run this stage again/);
    assert.equal(await page.getByText("Error code: extract-unreadable").isVisible(), false, "The code waits behind Details");
    await alert.getByText("Details", { exact: true }).click();
    await page.getByText("Error code: extract-unreadable").waitFor();
    assert.equal(await alert.getByRole("button", { name: "Copy code" }).count(), 1);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
    reports.push({ scenario, status: "PASS", externalRequests: unexpected.length });
    await context.close();
  }

  {
    // A file over the 10 MB upload limit is refused in the drop zone and never sent.
    const scenario = "oversized-upload";
    const context = await browser.newContext({ serviceWorkers: "block" });
    const uploads = [];
    const unexpected = [];
    const pageErrors = [];
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "POST") {
        uploads.push(request.url());
        return route.abort();
      }
      unexpected.push(request.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(new URL("/experience", base).href);
    const input = page.locator('input[type="file"]');
    await input.waitFor({ state: "attached" });
    await input.setInputFiles({
      name: "Oversized experience.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
    });
    const alert = page.getByRole("alert").filter({ hasText: "larger than 10 MB" });
    await alert.waitFor();
    assert.match(await alert.innerText(), /This file is larger than 10 MB\. Upload a smaller or split document\./);
    await page.waitForTimeout(300);
    assert.deepEqual(uploads, [], "An oversized file must not be sent");
    assert.equal(await page.getByRole("button", { name: "Browse files", exact: true }).isEnabled(), true, "The zone stays usable");
    assert.equal(new URL(page.url()).pathname, "/experience", "The user stays on the list page");
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
    reports.push({ scenario, status: "PASS", uploads: uploads.length, externalRequests: unexpected.length });
    await context.close();
  }
  {
    // Leaving mid-sequence asks first: Stay keeps indexing, Leave goes. A reload never shows the "Searchable now" panel.
    const scenario = "leave-while-indexing";
    const context = await browser.newContext({ serviceWorkers: "block" });
    const unexpected = [];
    const pageErrors = [];
    let posts = 0;
    const source = {
      id: "slow-fixture",
      file_name: "Synthetic slow fixture.docx",
      status: "approved",
      latest_approved_revision_id: "s1",
      active_revision_id: null,
      latest_draft_revision_id: null,
      active_version_number: null,
      latest_approved_version_number: 1,
      actions: ["index"],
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
      if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [source] } });
      if (url.pathname === "/api/experiences/slow-fixture" && request.method() === "GET") {
        return route.fulfill({
          json: {
            source,
            latest_extraction: { id: "x1", blocks: [], warnings: [] },
            latest_revision: { id: "s1", status: "approved", draft_version: 1, draft_json: null },
            approved_versions: [{ revision_id: "s1", version_number: 1, approved_at: "2026-11-11T10:00:00.000Z" }],
          },
        });
      }
      if (url.pathname === "/api/experiences/slow-fixture/index" && request.method() === "POST") {
        posts++;
        await new Promise((resolve) => setTimeout(resolve, 400));
        return route.fulfill({ json: { status: "indexing", next_action: "index", progress: { total_chunks: 50, prepared_chunks: posts, remaining_chunks: 50 - posts } } }).catch(() => {});
      }
      if (/\/revisions\/s1\/export$/.test(url.pathname)) {
        return route.fulfill({
          json: {
            revision: { revision: { revision_id: "s1", status: "approved", draft_version: 1 }, experiences: [], review_acknowledgements: { warnings: true, unassigned_blocks: true } },
            source_blocks: [],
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
    await page.goto(new URL("/experience/slow-fixture", base).href);
    await page.getByRole("button", { name: "Index now", exact: true }).click();
    await page.getByText(/passages ready/).first().waitFor();
    const fitCheck = page.getByRole("navigation").getByRole("link", { name: "Fit Check" });
    await fitCheck.click();
    await page.getByText("Leave while indexing?").waitFor();
    await page.getByRole("button", { name: "Stay" }).click();
    assert.equal(new URL(page.url()).pathname, "/experience/slow-fixture", "Stay keeps the page");
    const before = posts;
    await page.waitForTimeout(1000);
    assert.ok(posts > before, "indexing carries on after Stay");
    await fitCheck.click();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/");
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
    reports.push({ scenario, status: "PASS", posts });
    await context.close();
  }

  {
    // Two files upload one after another, each with its own status; the page stays on the list and starts nothing.
    const scenario = "multi-file-upload";
    const context = await browser.newContext({ serviceWorkers: "block" });
    const uploads = [];
    const unexpected = [];
    const pageErrors = [];
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [] } });
      if (url.pathname === "/api/experiences" && request.method() === "POST") {
        uploads.push(Date.now());
        const id = `upload-${uploads.length}`;
        return route.fulfill({ status: 201, json: { upload_state: "uploaded", source: { id, file_name: `${id}.docx`, status: "uploaded" } } });
      }
      unexpected.push(request.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(new URL("/experience", base).href);
    const input = page.locator('input[type="file"]');
    await input.waitFor({ state: "attached" });
    await input.setInputFiles([
      { name: "First experience.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("one") },
      { name: "Second experience.pdf", mimeType: "application/pdf", buffer: Buffer.from("two") },
    ]);
    const list = page.getByRole("heading", { name: "Uploads" }).locator("..");
    await page.waitForFunction(() => document.querySelectorAll("li").length >= 2 && [...document.querySelectorAll("li")].filter((li) => li.textContent?.includes("Uploaded")).length === 2);
    assert.equal(await list.getByRole("link", { name: "Open" }).count(), 2);
    assert.equal(uploads.length, 2);
    assert.equal(new URL(page.url()).pathname, "/experience", "A batch stays on the list");
    const autostart = await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("jdfit:autostart:")));
    assert.deepEqual(autostart, [], "A batch starts nothing on its own");
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
    reports.push({ scenario, status: "PASS", uploads: uploads.length });
    await context.close();
  }

  console.log(JSON.stringify({ status: "PASS", checks: reports }, null, 2));
} finally {
  await browser.close();
}
