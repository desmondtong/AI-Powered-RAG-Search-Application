// Browser checks for the "How it works" page (pipeline-explainer). Run against a loopback Next preview. The page must
// make no API request of its own; only the shared top-bar summary may ask for /api/experiences, which is mocked.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Loopback preview required");
const here = path.dirname(fileURLToPath(import.meta.url));
const snapshot = JSON.parse(readFileSync(path.join(here, "snapshot.json"), "utf8"));
const browser = await chromium.launch({ headless: true });
const reports = [];
const url = (p) => new URL(p, base).href;
const ACTS = ["Ingest", "Index", "Retrieve and judge"];
const MULTI_STEP = ["extraction", "quote-resolution", "review-schematic", "requirements", "facts", "validation", "open-in-source"];

/** Runs one scenario in a fresh context; records every request the page makes and fails on page errors or escapes. */
async function scenario(name, options, body) {
  const { failApi = false, contextOptions = {} } = options;
  const context = await browser.newContext({ serviceWorkers: "block", ...contextOptions });
  const apiCalls = [];
  const escaped = [];
  const pageErrors = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const target = new URL(request.url());
    if (target.origin !== base.origin) {
      escaped.push(request.url());
      return route.abort();
    }
    if (!target.pathname.startsWith("/api/")) return route.continue();
    apiCalls.push(target.pathname);
    if (failApi) return route.fulfill({ status: 503, json: { error: { message: "Synthetic outage" } } });
    if (target.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
    if (target.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [] } });
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  try {
    const details = (await body({ page, apiCalls })) ?? {};
    assert.deepEqual(pageErrors, [], `${name}: page errors`);
    assert.deepEqual(escaped, [], `${name}: no request may leave the preview origin (Supabase, Gemini or anything else)`);
    assert.ok(apiCalls.every((p) => p === "/api/experiences" || p === "/api/interviews"), `${name}: the page made its own API request: ${apiCalls.join(", ")}`);
    reports.push({ scenario: name, status: "PASS", ...details });
  } finally {
    await context.close();
  }
}

/** Opens the page and waits until it has hydrated, so figure controls are live. */
async function open(page, hash = "") {
  await page.goto(url(`/how-it-works${hash}`));
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => document.querySelectorAll("figure[data-figure] button").length > 0);
}

const figure = (page, id) => page.locator(`figure[data-figure="${id}"]`);
const caption = (page, id) => figure(page, id).getByTestId("figure-caption");
const position = (page, id) => figure(page, id).getByTestId("step-position");
const fusedOrder = (page) => figure(page, "hybrid-search").getByTestId("fused").locator("li[data-id]").evaluateAll((items) =>
  items
    .map((item) => ({ id: item.dataset.id, y: new DOMMatrixReadOnly(getComputedStyle(item).transform).m42 }))
    .sort((a, b) => a.y - b.y)
    .map((item) => item.id),
);

async function stepToEnd(page, id) {
  const fig = figure(page, id);
  await fig.scrollIntoViewIfNeeded();
  for (let guard = 0; guard < 10; guard += 1) {
    const next = fig.getByRole("button", { name: "Next" });
    if ((await next.count()) === 0) break;
    await next.click();
  }
  await fig.getByRole("button", { name: "Replay" }).waitFor();
}

try {
  await scenario("page-loads-without-api", { failApi: true }, async ({ page }) => {
    await open(page);
    await page.getByRole("heading", { level: 1, name: "How it works" }).waitFor();
    assert.match(await page.title(), /How it works.*JD Fit Check/);
    assert.deepEqual(await page.locator("main section[id^='act-'] > h2").allInnerTexts(), ACTS);
    // Every multi-step figure is stepped to its end and every control is used, with no request of its own.
    for (const id of MULTI_STEP) await stepToEnd(page, id);
    await figure(page, "chunking").getByRole("slider", { name: "Child target size" }).fill("400");
    await figure(page, "embedding-text").getByRole("checkbox", { name: "Show headers in the embedding text" }).uncheck();
    await figure(page, "eligibility").getByRole("radio", { name: "File deleted" }).check();
    await figure(page, "hybrid-search").getByRole("checkbox", { name: "Keyword side on" }).uncheck();
    await figure(page, "context-packing").getByRole("slider", { name: "Context budget (scaled down)" }).fill("1000");
    await page.waitForTimeout(300);
    assert.equal(await page.locator("header p[aria-live]").count(), 0, "the pill is omitted when the count cannot load");
  });

  await scenario("reached-from-help", {}, async ({ page }) => {
    // The explainer is no longer a top-bar destination: Help's "How the matching works" links to it, and Help stays current.
    await page.goto(url("/"));
    const nav = page.getByRole("navigation", { name: "Primary" });
    assert.equal(await nav.getByRole("link", { name: "How it works", exact: true }).count(), 0);
    await nav.getByRole("link", { name: "Help", exact: true }).click();
    await page.waitForURL(url("/help"));
    await page.getByRole("link", { name: "Open the explainer" }).filter({ visible: true }).click();
    await page.waitForURL(url("/how-it-works"));
    await page.getByRole("heading", { level: 1, name: "How it works" }).waitFor();
    assert.equal(await nav.locator('[aria-current="page"]').innerText(), "Help");
  });

  await scenario("act-anchor-below-top-bar", { contextOptions: { viewport: { width: 1280, height: 700 } } }, async ({ page }) => {
    await open(page, "#retrieve");
    const heading = page.getByRole("heading", { level: 2, name: "Retrieve and judge" });
    await heading.waitFor();
    await page.waitForFunction(() => window.scrollY > 0);
    const barHeight = await page.locator("header").first().evaluate((el) => el.getBoundingClientRect().height);
    const box = await heading.boundingBox();
    assert.ok(box && box.y >= barHeight, `heading top ${box?.y} is below the ${barHeight}px top bar`);
  });

  await scenario("overview-map-jumps", {}, async ({ page }) => {
    await open(page);
    const overview = page.getByRole("navigation", { name: "The pipeline at a glance" });
    assert.deepEqual(
      await overview.locator("a > span:first-child").allInnerTexts(),
      ["Extract", "Parse", "Review", "Index", "Search", "Judge", "Cite"],
    );
    await overview.getByRole("link", { name: /^Search/ }).click();
    await page.waitForURL(url("/how-it-works#hybrid-search"));
    await page.getByRole("heading", { level: 3, name: "Hybrid search" }).waitFor();
  });

  await scenario("stepper-controls", {}, async ({ page }) => {
    await open(page);
    const fig = figure(page, "extraction");
    assert.equal(await position(page, "extraction").innerText(), "Step 1 of 4");
    assert.ok(await fig.getByRole("button", { name: "Back" }).isDisabled());
    const first = await caption(page, "extraction").innerText();
    await fig.getByRole("button", { name: "Next" }).click();
    assert.equal(await position(page, "extraction").innerText(), "Step 2 of 4");
    assert.notEqual(await caption(page, "extraction").innerText(), first);
    assert.ok(await fig.getByRole("button", { name: "Back" }).isEnabled());
    await stepToEnd(page, "extraction");
    await fig.getByRole("button", { name: "Replay" }).click();
    assert.equal(await position(page, "extraction").innerText(), "Step 1 of 4");
    assert.equal(await caption(page, "extraction").innerText(), first);
  });

  await scenario("keyboard-only", {}, async ({ page }) => {
    await open(page);
    const next = figure(page, "quote-resolution").getByRole("button", { name: "Next" });
    await next.focus();
    await page.keyboard.press("Enter");
    assert.equal(await position(page, "quote-resolution").innerText(), "Step 2 of 4");
    const k = figure(page, "hybrid-search").getByRole("slider", { name: "k", exact: true });
    await k.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await k.inputValue(), "59");
    const deleted = figure(page, "eligibility").getByRole("radio", { name: "Live" });
    await deleted.focus();
    await page.keyboard.press("ArrowRight");
    assert.ok(await figure(page, "eligibility").getByRole("radio", { name: "New draft started" }).isChecked());
  });

  await scenario("hybrid-search-controls", {}, async ({ page }) => {
    await open(page);
    const fig = figure(page, "hybrid-search");
    await fig.getByRole("radio", { name: "R3 · Event streaming with Apache Kafka" }).check();
    await page.waitForTimeout(600);
    const fused = await fusedOrder(page);
    assert.ok(fused.slice(0, 5).includes("P3"), `P3 in the top 5: ${fused}`);
    const k = fig.getByRole("slider", { name: "k", exact: true });
    await k.fill("0");
    await page.waitForTimeout(600);
    const atZero = await fusedOrder(page);
    assert.notDeepEqual(atZero, fused, "changing k reorders the fused list");
    await k.fill("60");
    await fig.getByRole("checkbox", { name: "Keyword side on" }).uncheck();
    await page.waitForTimeout(600);
    const vectorOnly = await fusedOrder(page);
    assert.ok(!vectorOnly.slice(0, 5).includes("P3"), `P3 drops out with the keyword side off: ${vectorOnly}`);
  });

  await scenario("chunking-and-embedding-text", {}, async ({ page }) => {
    await open(page);
    const chunks = figure(page, "chunking");
    const count = async () => Number((await chunks.getByTestId("chunk-count").innerText()).match(/^(\d+)/)[1]);
    assert.equal(await count(), snapshot.example.children.length, "the default target matches the indexed plan");
    await chunks.getByRole("slider", { name: "Child target size" }).fill("400");
    assert.ok((await count()) > snapshot.example.children.length);
    const embedding = figure(page, "embedding-text");
    const cited = await embedding.getByTestId("cited-text").innerText();
    await embedding.getByRole("checkbox", { name: "Show headers in the embedding text" }).uncheck();
    await page.waitForTimeout(400);
    assert.equal(await embedding.getByTestId("cited-text").innerText(), cited, "cited text never changes");
    const running = snapshot.example.children.find((child) => child.running);
    assert.equal(await embedding.locator("[data-headers]").getAttribute("data-headers"), "false", "headers hidden");
    assert.equal(await embedding.getByTestId("embedded-length").innerText(), `${running.child_text.length} characters embedded`);
  });

  await scenario("eligibility-and-packing", {}, async ({ page }) => {
    await open(page);
    const eligibility = figure(page, "eligibility");
    await eligibility.getByRole("radio", { name: "File deleted" }).check();
    assert.match(await eligibility.getByTestId("eligibility-explanation").innerText(), /can be retrieved or cited/);
    assert.equal(await eligibility.getByText("searchable", { exact: true }).count(), 0);
    assert.ok((await eligibility.getByText("unreachable", { exact: true }).count()) > 0);
    const packing = figure(page, "context-packing");
    await packing.getByRole("slider", { name: "Context budget (scaled down)" }).fill("2000");
    assert.ok((await packing.locator('td[data-mode="partial"]').count()) > 0, "an experience that does not fit whole is partial");
    const firstRound = await packing.locator("tbody tr").evaluateAll((rows) => rows.map((row) => row.querySelectorAll("td")[0]?.dataset.mode));
    assert.ok(firstRound.every((mode) => mode !== "skipped"), `every requirement keeps its best experience: ${firstRound}`);
  });

  await scenario("review-and-validation-steps", {}, async ({ page }) => {
    await open(page);
    const review = figure(page, "review-schematic");
    const marker = review.getByTestId("approval-marker");
    assert.equal(await marker.getAttribute("data-unlocked"), "false");
    await review.getByRole("button", { name: "Next" }).click();
    assert.equal(await marker.getAttribute("data-unlocked"), "false", "still locked while blocks are being handled");
    await review.getByRole("button", { name: "Next" }).click();
    assert.equal(await marker.getAttribute("data-unlocked"), "true");
    await stepToEnd(page, "validation");
    assert.match(await figure(page, "validation").getByTestId("validated").innerText(), /partial/i);
    await stepToEnd(page, "open-in-source");
    assert.equal(await figure(page, "open-in-source").locator("mark").getAttribute("data-highlighted"), "true");
  });

  await scenario("embedding-space", {}, async ({ page }) => {
    await open(page);
    const fig = figure(page, "embedding-space");
    if (!snapshot.embedding) {
      await fig.getByTestId("embedding-missing").waitFor();
      return { note: "embedding snapshot not generated; the figure shows its notice" };
    }
    await fig.getByRole("radio", { name: /^Running example query/ }).check();
    assert.ok((await fig.getByTestId("neighbours").locator("li[data-running]").count()) === 1, "the running example is a neighbour");
  });

  await scenario("reduced-motion", { contextOptions: { reducedMotion: "reduce" } }, async ({ page }) => {
    await open(page);
    const fig = figure(page, "review-schematic");
    await fig.getByRole("button", { name: "Next" }).click();
    assert.equal(await position(page, "review-schematic").innerText(), "Step 2 of 4");
    const duration = await fig.locator("li[data-state]").first().evaluate((el) => getComputedStyle(el).transitionDuration);
    assert.match(duration, /^0s(, 0s)*$/, `no animated movement under reduced motion: ${duration}`);
    assert.match(await caption(page, "review-schematic").innerText(), /Unassigned blocks/);
  });

  await scenario("mini-map-wide", { contextOptions: { viewport: { width: 1280, height: 800 } } }, async ({ page }) => {
    await open(page);
    const mini = page.getByTestId("mini-map");
    await mini.waitFor({ state: "visible" });
    await page.locator("#index").scrollIntoViewIfNeeded();
    await page.evaluate(() => document.getElementById("chunking").scrollIntoView());
    await page.waitForFunction(() => document.querySelector('[data-testid="mini-map"] [aria-current="true"]')?.textContent?.includes("Index"));
    await page.evaluate(() => document.getElementById("hybrid-search").scrollIntoView());
    await page.waitForFunction(() => document.querySelector('[data-testid="mini-map"] [aria-current="true"]')?.textContent?.includes("Retrieve and judge"));
    assert.ok(await mini.isVisible(), "the mini-map stays visible while scrolling");
  });

  await scenario("phone-width", { contextOptions: { viewport: { width: 375, height: 800 } } }, async ({ page }) => {
    await open(page);
    await page.getByRole("heading", { level: 1, name: "How it works" }).waitFor();
    assert.ok(!(await page.getByTestId("mini-map").isVisible()), "no mini-map on phones");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375), "no horizontal scroll at 375 px");
  });

  await scenario("dark-appearance", { contextOptions: { colorScheme: "dark" } }, async ({ page }) => {
    await open(page);
    const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(ground, "rgb(15, 18, 24)");
    const card = await figure(page, "extraction").evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(card, "rgb(21, 26, 36)", "figures use the dark card token");
  });

  console.log(JSON.stringify({ status: "PASS", checks: reports }, null, 2));
} finally {
  await browser.close();
}
