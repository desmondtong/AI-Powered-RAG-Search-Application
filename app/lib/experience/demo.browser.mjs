// Browser checks for the public demo's UI (add-public-demo-workspaces, design D9): the demo banner, "Demo visitor" in
// the account menu, the upload notice and the sample-file button, and the inline quota and capacity messages. Then the
// owner service, which must render none of it.
// DEMO_PREVIEW_URL is a loopback preview started with PUBLIC_DEMO=true and no publishable key, so the proxy never
// reaches Supabase; EXPERIENCE_PREVIEW_URL is the owner-mode preview. Every API request is intercepted.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const demoBase = process.env.DEMO_PREVIEW_URL ? new URL(process.env.DEMO_PREVIEW_URL) : null;
const ownerBase = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
for (const base of [demoBase, ownerBase].filter(Boolean)) {
  assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Loopback preview required");
}
const browser = await chromium.launch({ headless: true });
const reports = [];

const JD =
  "Senior Backend Engineer (synthetic)\nYou will design, build and run the dispatch platform's backend services with a small team.\nRequired: TypeScript APIs, PostgreSQL, on-call, Kubernetes.\nPreferred: mentoring, Kafka.";
const QUOTA = { error: { code: "demo-quota-reached", message: "This demo workspace has used all of its files. Delete a file or come back after the workspace expires.", details: { kind: "sources" } } };
const CAPACITY = { error: { code: "demo-capacity-reached", message: "The demo has reached today's capacity. Please try again tomorrow.", retryable: false } };

// The seeded sample, as the list shows it once the workspace is ready.
const SEEDED = {
  id: "seeded-sample",
  file_name: "seeded-profile.docx",
  status: "indexed",
  latest_extraction_id: "x1",
  latest_draft_revision_id: null,
  latest_approved_revision_id: "seeded-rev-1",
  active_revision_id: "seeded-rev-1",
  active_version_number: 1,
  latest_approved_version_number: 1,
  actions: ["edit-approved"],
  failure: null,
  cleanup_error: null,
};

async function scenario(base, name, body, { sources = [] } = {}) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const unexpected = [];
  const pageErrors = [];
  const uploads = [];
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
    if (url.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources } });
    if (url.pathname === "/api/experiences" && request.method() === "POST") {
      uploads.push(request.postDataBuffer() ?? Buffer.alloc(0));
      return route.fulfill({ status: 429, json: QUOTA });
    }
    if (url.pathname === "/api/jd-fit" && request.method() === "POST") return route.fulfill({ status: 429, json: CAPACITY });
    unexpected.push(request.url());
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const result = await body({ page, uploads });
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(unexpected, [], "No real or unmocked API request may escape");
  reports.push({ scenario: name, status: "PASS", ...(result ?? {}) });
  await context.close();
}

try {
  if (demoBase) {
    await scenario(demoBase, "demo-banner-and-visitor", async ({ page }) => {
      await page.goto(new URL("/", demoBase).href);
      const banner = page.getByRole("region", { name: "Demo" });
      await banner.waitFor();
      assert.match(await banner.innerText(), /private demo workspace that only you can see/);
      assert.match(await banner.innerText(), /anonymous usage stats \(device, country, network\), never your IP address/);
      assert.equal(await page.getByRole("button", { name: "Account: Demo visitor" }).count(), 1);
      // The Demo activity page is owner-only: no link in the demo's account menu, and the demo answers 404 for it.
      await page.getByRole("button", { name: "Account: Demo visitor" }).click();
      await page.getByRole("menuitem", { name: "Settings" }).waitFor();
      assert.equal(await page.getByRole("menuitem", { name: "Demo activity" }).count(), 0);
      await page.keyboard.press("Escape");
      const activity = await page.request.get(new URL("/activity", demoBase).href);
      assert.equal(activity.status(), 404, "the demo does not serve the activity page");
      await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Experience", exact: true }).click();
      await page.waitForURL("**/experience");
      assert.equal(await page.getByRole("region", { name: "Demo" }).count(), 1, "the banner stays on every page");
    });

    await scenario(demoBase, "demo-upload-notice-sample-file-and-quota", async ({ page, uploads }) => {
      await page.goto(new URL("/experience", demoBase).href);
      const notice = page.getByText(/Don't upload confidential documents/);
      await notice.waitFor();
      assert.ok(await notice.isVisible(), "the upload notice shows before any file is chosen");
      await page.getByRole("button", { name: "Use a sample file" }).click();
      const alert = page.getByRole("alert").filter({ hasText: "used all of its files" });
      await alert.waitFor();
      assert.equal(uploads.length, 1);
      const body = uploads[0].toString("latin1");
      assert.match(body, /filename="upload-sample\.docx"/);
      assert.match(body, /Content-Type: application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document/);
      assert.ok(body.includes("PK\u0003\u0004"), "the sample is a real DOCX (zip) file");
    });

    await scenario(demoBase, "demo-fit-check-capacity", async ({ page }) => {
      await page.goto(new URL("/", demoBase).href);
      await page.getByRole("textbox", { name: "Job description" }).fill(JD);
      await page.getByRole("button", { name: "Evaluate fit" }).click();
      await page.getByText("The demo has reached today's capacity. Please try again tomorrow.").waitFor();
    }, { sources: [SEEDED] });
  }

  await scenario(ownerBase, "owner-has-no-demo-ui", async ({ page }) => {
    await page.goto(new URL("/experience", ownerBase).href);
    await page.getByRole("heading", { name: "Upload experience file" }).waitFor();
    // Let streamed request-time content (the account slot, a banner if there were one) arrive.
    await page.getByRole("button", { name: /^Account/ }).waitFor();
    assert.equal(await page.getByRole("region", { name: "Demo" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Use a sample file" }).count(), 0);
    assert.equal(await page.getByText(/Don't upload confidential documents/).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Account: Demo visitor" }).count(), 0);
    await page.getByRole("button", { name: /^Account/ }).click();
    await page.getByRole("menuitem", { name: "Demo activity" }).waitFor();
  });

  console.log(JSON.stringify(reports, null, 2));
} finally {
  await browser.close();
}
