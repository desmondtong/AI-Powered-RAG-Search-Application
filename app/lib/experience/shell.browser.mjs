// Browser checks for the application shell: top bar, account menu, appearance and Help.
// Run against a loopback Next preview. Every API request is intercepted; unexpected APIs
// and external requests are blocked.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = new URL(process.env.EXPERIENCE_PREVIEW_URL || "http://127.0.0.1:3033");
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname), "Loopback preview required");
const browser = await chromium.launch({ headless: true });
const reports = [];

/** An indexed source summary as `/api/experiences` returns it. */
function indexedSource(id) {
  return {
    id,
    file_name: `Synthetic ${id}.docx`,
    status: "indexed",
    latest_approved_revision_id: `${id}-r1`,
    active_revision_id: `${id}-r1`,
    latest_draft_revision_id: null,
    active_version_number: 1,
    latest_approved_version_number: 1,
    actions: [],
    failure: null,
    cleanup_error: null,
  };
}

/**
 * Runs one scenario in a fresh context. `sources` is what the source list returns; `failApi` makes every API
 * call fail instead. Page errors and escaped requests fail the scenario.
 */
async function scenario(name, options, body) {
  const { sources = [], failApi = false, contextOptions = {}, summaryDelayMs = 0 } = options;
  const context = await browser.newContext({ serviceWorkers: "block", ...contextOptions });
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
    if (failApi) return route.fulfill({ status: 503, json: { error: { message: "Synthetic outage" } } });
    if (url.pathname === "/api/resume-tailor" && request.method() === "GET") return route.fulfill({ json: { enabled: false } });
    if (url.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
    if (url.pathname === "/api/experiences" && request.method() === "GET") {
      if (summaryDelayMs) await new Promise((resolve) => setTimeout(resolve, summaryDelayMs));
      return route.fulfill({ json: { sources } }).catch(() => {});
    }
    unexpected.push(request.url());
    return route.abort();
  });
  const newPage = async () => {
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${error.message}`));
    return page;
  };
  try {
    const details = (await body({ context, newPage })) ?? {};
    assert.deepEqual(pageErrors, [], `${name}: page errors`);
    assert.deepEqual(unexpected, [], `${name}: no real or unmocked request may escape`);
    reports.push({ scenario: name, status: "PASS", ...details });
  } finally {
    await context.close();
  }
}

const url = (path) => new URL(path, base).href;

const LIGHT_GROUND = "rgb(244, 246, 249)";
const DARK_GROUND = "rgb(15, 18, 24)";
const STORAGE_KEY = "jdfit:appearance";

/** The page background now. */
const ground = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/**
 * Records the theme in the first animation frame, which runs in the first rendering opportunity, after the
 * render-blocking stylesheet and the head script and before anything is painted.
 */
const FIRST_FRAME_PROBE = `
  requestAnimationFrame(() => {
    window.__firstFrame = {
      theme: document.documentElement.getAttribute("data-theme"),
      ground: getComputedStyle(document.body).backgroundColor,
    };
  });
`;
const firstFrame = async (page) => {
  await page.waitForFunction(() => window.__firstFrame !== undefined);
  return page.evaluate(() => window.__firstFrame);
};

const radio = (page, label) => page.getByRole("radio", { name: new RegExp(`^${label}`) });

async function expectChecked(page, label) {
  await page.waitForFunction(
    (name) => [...document.querySelectorAll('[role="radio"]')].some(
      (el) => el.closest("label")?.textContent?.startsWith(name) && el.getAttribute("aria-checked") === "true",
    ),
    label,
  );
}

try {
  await scenario("shell-loads", {}, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/"));
    await page.getByRole("navigation", { name: "Primary" }).waitFor();
  });

  await scenario("appearance-first-visit-auto", { contextOptions: { colorScheme: "light" } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/settings"));
    await page.getByRole("heading", { level: 1, name: "Settings" }).waitFor();
    assert.match(await page.title(), /Settings.*JD Fit Check/);
    await expectChecked(page, "Auto");
    assert.equal(await page.getByRole("radio").count(), 3);
    assert.equal(await ground(page), LIGHT_GROUND);
    // Auto follows an operating-system change while the page is open.
    await page.emulateMedia({ colorScheme: "dark" });
    assert.equal(await ground(page), DARK_GROUND);
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY), null);
  });

  await scenario("appearance-dark-on-light", { contextOptions: { colorScheme: "light" } }, async ({ context, newPage }) => {
    await context.addInitScript(FIRST_FRAME_PROBE);
    const page = await newPage();
    await page.goto(url("/settings"));
    await expectChecked(page, "Auto");
    await radio(page, "Dark").click();
    await expectChecked(page, "Dark");
    assert.equal(await ground(page), DARK_GROUND, "Dark applies at once");
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY), "dark");
    await page.reload();
    assert.deepEqual(await firstFrame(page), { theme: "dark", ground: DARK_GROUND }, "first frame after reload");
    await expectChecked(page, "Dark");
    await page.goto(url("/experience"));
    assert.deepEqual(await firstFrame(page), { theme: "dark", ground: DARK_GROUND }, "first frame on another page");
    // A fixed choice ignores the operating system.
    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    assert.equal(await ground(page), DARK_GROUND);
    // Client-side navigation keeps the theme.
    await page.getByRole("link", { name: "Fit Check", exact: true }).click();
    await page.waitForURL(url("/"));
    assert.equal(await ground(page), DARK_GROUND);
  });

  await scenario("appearance-light-on-dark", { contextOptions: { colorScheme: "dark" } }, async ({ context, newPage }) => {
    await context.addInitScript(FIRST_FRAME_PROBE);
    const page = await newPage();
    await page.goto(url("/settings"));
    assert.equal(await ground(page), DARK_GROUND, "Auto on a dark system");
    await radio(page, "Light").click();
    assert.equal(await ground(page), LIGHT_GROUND);
    await page.goto(url("/"));
    assert.deepEqual(await firstFrame(page), { theme: "light", ground: LIGHT_GROUND });
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    assert.equal(await ground(page), LIGHT_GROUND, "a fixed choice ignores the system");
    // Back to Auto follows the system again.
    await page.goto(url("/settings"));
    await radio(page, "Auto").click();
    assert.equal(await ground(page), DARK_GROUND);
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-theme")), false);
  });

  await scenario("appearance-keyboard", { contextOptions: { colorScheme: "light" } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/settings"));
    await expectChecked(page, "Auto");
    await radio(page, "Auto").focus();
    await page.keyboard.press("ArrowRight");
    await expectChecked(page, "Light");
    await page.keyboard.press("ArrowRight");
    await expectChecked(page, "Dark");
    assert.equal(await ground(page), DARK_GROUND);
  });

  await scenario("appearance-other-tab", { contextOptions: { colorScheme: "light" } }, async ({ newPage }) => {
    const other = await newPage();
    await other.goto(url("/"));
    assert.equal(await ground(other), LIGHT_GROUND);
    const page = await newPage();
    await page.goto(url("/settings"));
    await radio(page, "Dark").click();
    await other.waitForFunction((dark) => getComputedStyle(document.body).backgroundColor === dark, DARK_GROUND);
    await radio(page, "Auto").click();
    await other.waitForFunction((light) => getComputedStyle(document.body).backgroundColor === light, LIGHT_GROUND);
  });

  await scenario("appearance-storage-blocked", { contextOptions: { colorScheme: "light" } }, async ({ context, newPage }) => {
    await context.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("Storage is blocked", "SecurityError");
        },
      });
    });
    const page = await newPage();
    await page.goto(url("/settings"));
    await expectChecked(page, "Auto");
    assert.equal(await ground(page), LIGHT_GROUND);
    await radio(page, "Dark").click();
    await expectChecked(page, "Dark");
    assert.equal(await ground(page), DARK_GROUND, "the choice still applies to this page view");
    // Next's route announcer is always a role="alert" region; any other alert would be an error shown to the user.
    assert.equal(await page.locator('[role="alert"]:not(#__next-route-announcer__)').count(), 0);
  });

  const IAP_HEADER = { "x-goog-authenticated-user-email": "accounts.google.com:desmond@example.com" };
  const primaryNav = (page) => page.getByRole("navigation", { name: "Primary" });

  await scenario("account-signed-in", { contextOptions: { extraHTTPHeaders: IAP_HEADER } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/"));
    const avatar = page.getByRole("button", { name: "Account: desmond@example.com", exact: true });
    await avatar.waitFor();
    assert.equal((await avatar.innerText()).trim(), "D");
    await avatar.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    assert.match(await menu.innerText(), /desmond@example\.com/);
    // The owner service also links the Demo activity page (add-demo-analytics); the demo menu never does.
    assert.deepEqual(await menu.getByRole("menuitem").allInnerTexts(), ["Settings", "Demo activity"]);
    assert.deepEqual(await menu.getByRole("menuitemradio").allInnerTexts(), ["Auto", "Light", "Dark"]);
    assert.equal(await page.getByText(/sign out|log out|logout/i).count(), 0, "no sign-out anywhere");
    await menu.getByRole("menuitem", { name: "Settings" }).click();
    await page.waitForURL(url("/settings"));
    await menu.waitFor({ state: "hidden" });
    assert.equal(await primaryNav(page).locator('[aria-current="page"]').count(), 0, "Settings is not a destination");
  });

  await scenario("account-anonymous", {}, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/experience"));
    const avatar = page.getByRole("button", { name: "Account", exact: true });
    await avatar.waitFor();
    assert.equal((await avatar.innerText()).trim(), "", "neutral avatar shows an icon, not a letter");
    await avatar.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    // The owner service also links the Demo activity page (add-demo-analytics); the demo menu never does.
    assert.deepEqual(await menu.getByRole("menuitem").allInnerTexts(), ["Settings", "Demo activity"]);
    assert.doesNotMatch(await menu.innerText(), /@/);
  });

  await scenario("account-keyboard", { contextOptions: { extraHTTPHeaders: IAP_HEADER } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/"));
    // A key pressed before hydration reaches the trigger only as a click, which focuses the popup instead of an item.
    await page.waitForLoadState("networkidle");
    const avatar = page.getByRole("button", { name: /^Account: / });
    for (const key of ["Enter", "Space", "ArrowDown"]) {
      await avatar.focus();
      await page.keyboard.press(key);
      await page.getByRole("menu").waitFor();
      await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitemradio");
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), "Auto", `${key} focuses the first item`);
      await page.keyboard.press("Escape");
      await page.getByRole("menu").waitFor({ state: "hidden" });
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Account: desmond@example.com");
    }
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitemradio");
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitem");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), "Demo activity", "End reaches the last item");
    await page.keyboard.press("ArrowUp");
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Settings");
    await page.keyboard.press("Enter");
    await page.waitForURL(url("/settings"));
  });

  // F25: Appearance in the account menu applies at once and the Settings page agrees.
  await scenario("account-menu-appearance", { contextOptions: { colorScheme: "light" } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/experience"));
    await page.getByRole("button", { name: "Account", exact: true }).click();
    const dark = page.getByRole("menuitemradio", { name: "Dark" });
    await dark.click();
    await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
    assert.equal(await dark.getAttribute("aria-checked"), "true", "the menu stays open and shows the choice");
    await page.keyboard.press("Escape");
    await page.goto(url("/settings"));
    await expectChecked(page, "Dark");
  });

  await scenario(
    "top-bar-phone-width",
    { sources: ["a", "b", "c"].map(indexedSource), summaryDelayMs: 1500, contextOptions: { viewport: { width: 375, height: 800 } } },
    async ({ newPage }) => {
      const page = await newPage();
      await page.goto(url("/"));
      const nav = primaryNav(page);
      const DESTINATIONS = ["Fit Check", "Experience", "Help"];
      assert.deepEqual(
        await nav.getByRole("link").evaluateAll((links) => links.map((link) => link.textContent.trim())),
        DESTINATIONS,
        "three text destinations in order (F16)",
      );
      assert.equal(await nav.locator("svg").count(), 0, "no icon-only destination");
      for (const name of DESTINATIONS) await nav.getByRole("link", { name, exact: true }).waitFor();
      // While the summary loads, a skeleton holds the pill's place; the account button does not move when it lands.
      await page.locator("[data-pill-skeleton]").waitFor();
      const accountBefore = await page.getByRole("button", { name: "Account", exact: true }).boundingBox();
      const pill = page.locator("header p[aria-live]");
      await pill.getByText("3 indexed", { exact: true }).waitFor();
      const accountAfter = await page.getByRole("button", { name: "Account", exact: true }).boundingBox();
      assert.equal(accountAfter.x, accountBefore.x, "no shift in the top bar when the count arrives");
      assert.equal(await pill.locator("svg").count(), 0, "the phone pill says it in words (F5)");
      assert.match(await pill.textContent(), /3 files indexed/, "the full wording stays for assistive technology");
      await page.getByRole("button", { name: "Account", exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375), "no horizontal scroll at 375 px");
      for (const locator of [
        ...DESTINATIONS.map((name) => nav.getByRole("link", { name, exact: true })),
        pill,
        page.getByRole("button", { name: "Account", exact: true }),
      ]) {
        const box = await locator.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= 375 && box.y < 56, "every top-bar item is on the one row");
      }
    },
  );

  await scenario("top-bar-wide", { sources: ["a", "b", "c"].map(indexedSource), summaryDelayMs: 1500 }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/"));
    await page.locator("[data-pill-skeleton]").waitFor();
    const accountBefore = await page.getByRole("button", { name: "Account", exact: true }).boundingBox();
    await page.locator("header p[aria-live]").waitFor();
    const accountAfter = await page.getByRole("button", { name: "Account", exact: true }).boundingBox();
    assert.equal(accountAfter.x, accountBefore.x, "no shift in the top bar when the count arrives");
    // The visible wording; the phone-only screen-reader copy is the hidden second match.
    await page.locator("header").getByText("3 files indexed", { exact: true }).filter({ visible: true }).waitFor();
    await page.locator("header").getByText("JD Fit Check", { exact: true }).waitFor({ state: "visible" });
    await primaryNav(page).getByRole("link", { name: "Fit Check", exact: true }).and(page.locator('[aria-current="page"]')).waitFor();
    assert.equal(await primaryNav(page).getByText("How it works", { exact: true }).count(), 0, "the explainer is reached from Help (F16)");
  });

  await scenario("help-current-on-explainer", {}, async ({ newPage }) => {
    // F16, F25: Help's last section links to the explainer, and Help stays current there.
    const page = await newPage();
    await page.goto(url("/help#matching"));
    await page.locator("main").filter({ visible: true }).getByRole("link", { name: "Open the explainer" }).click();
    await page.waitForURL(url("/how-it-works"));
    await page.getByRole("heading", { level: 1, name: "How it works" }).waitFor();
    assert.equal(await primaryNav(page).locator('[aria-current="page"]').innerText(), "Help");
  });

  await scenario("explainer-heading-lines-up", { contextOptions: { viewport: { width: 1440, height: 900 } } }, async ({ newPage }) => {
    // F24: the explainer's heading starts at the same x as Help's.
    const page = await newPage();
    const left = async (path) => {
      await page.goto(url(path));
      const heading = page.getByRole("heading", { level: 1 }).first();
      await heading.waitFor();
      return (await heading.boundingBox()).x;
    };
    const help = await left("/help");
    const explainer = await left("/how-it-works");
    assert.ok(Math.abs(help - explainer) <= 1, `Help at ${help}, How it works at ${explainer}`);
  });

  await scenario("help-measure", { contextOptions: { viewport: { width: 1440, height: 900 } } }, async ({ newPage }) => {
    // F34: no paragraph, step or definition runs much past 75 characters per line at 1440 px.
    const page = await newPage();
    await page.goto(url("/help"));
    await page.getByRole("heading", { level: 1, name: "Help" }).waitFor();
    const widest = await page.evaluate(() => {
      const main = [...document.querySelectorAll("main")].find((element) => element.offsetParent !== null);
      const probe = document.createElement("span");
      let worst = 0;
      for (const element of main.querySelectorAll("section p, section ol li span:last-child, section dd")) {
        const style = getComputedStyle(element);
        probe.style.font = style.font;
        probe.textContent = "abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 ".repeat(2);
        document.body.append(probe);
        const perChar = probe.getBoundingClientRect().width / probe.textContent.length;
        probe.remove();
        worst = Math.max(worst, element.getBoundingClientRect().width / perChar);
      }
      return worst;
    });
    assert.ok(widest <= 80, `widest line holds about ${Math.round(widest)} characters`);
  });

  const SECTIONS = ["Fit Check", "Experience", "Reviewing a draft", "When something goes wrong", "Settings", "How the matching works"];
  // Next keeps previously visited routes in the DOM, hidden, after client-side navigation; look at the shown page only.
  const visibleMain = (page) => page.locator("main").filter({ visible: true });
  const sectionHeadings = (page) => visibleMain(page).locator("section h2");

  await scenario("help-page", {}, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/"));
    await primaryNav(page).getByRole("link", { name: "Help", exact: true }).click();
    await page.waitForURL(url("/help"));
    await page.getByRole("heading", { level: 1, name: "Help" }).waitFor();
    assert.match(await page.title(), /Help.*JD Fit Check/);
    assert.equal(await primaryNav(page).locator('[aria-current="page"]').innerText(), "Help");
    assert.deepEqual(await sectionHeadings(page).allInnerTexts(), SECTIONS);
    const experience = visibleMain(page).locator("section").filter({ has: page.getByRole("heading", { name: "Experience", exact: true }) });
    const stages = await experience.locator("dt").allInnerTexts();
    assert.deepEqual(stages, ["Upload", "Extract", "Parse", "Review", "Approve", "Index"]);
    // The table of contents moves to a section and updates the hash.
    const toc = page.getByRole("navigation", { name: "On this page" });
    assert.deepEqual(await toc.getByRole("link").allInnerTexts(), SECTIONS);
    await toc.getByRole("link", { name: "Settings", exact: true }).click();
    await page.waitForURL(url("/help#settings"));
    await toc.getByRole("link", { name: "Reviewing a draft", exact: true }).click();
    await page.waitForURL(url("/help#review"));
    await page.getByRole("heading", { name: "Reviewing a draft", level: 2 }).waitFor();
  });

  await scenario("help-anchor-below-top-bar", { contextOptions: { viewport: { width: 1280, height: 600 } } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/help#experience"));
    const heading = page.getByRole("heading", { name: "Experience", level: 2 });
    await heading.waitFor();
    await page.waitForFunction(() => window.scrollY > 0);
    const barHeight = await page.locator("header").first().evaluate((el) => el.getBoundingClientRect().height);
    const top = (await heading.boundingBox()).y;
    assert.ok(top >= barHeight, `heading top ${top} is below the ${barHeight}px top bar`);
    // On wide screens the table of contents stays visible while the sections scroll.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const tocBox = await page.getByRole("navigation", { name: "On this page" }).boundingBox();
    assert.ok(tocBox.y >= barHeight && tocBox.y < 600, "the sticky table of contents stays in view");
  });

  await scenario("help-phone-width", { contextOptions: { viewport: { width: 375, height: 800 } } }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/help"));
    const toc = page.getByRole("navigation", { name: "On this page" });
    await toc.waitFor();
    const tocBox = await toc.boundingBox();
    const firstSection = await visibleMain(page).locator("section").first().boundingBox();
    assert.ok(tocBox.y + tocBox.height <= firstSection.y, "the table of contents sits above the first section");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375), "no horizontal scroll at 375 px");
  });

  await scenario("help-without-api", { failApi: true }, async ({ newPage }) => {
    const page = await newPage();
    const apiCalls = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) apiCalls.push(new URL(request.url()).pathname);
    });
    await page.goto(url("/help"));
    assert.deepEqual(await sectionHeadings(page).allInnerTexts(), SECTIONS);
    await page.waitForTimeout(300);
    // Only the shared top-bar summary may ask the API; the Help page itself makes no request.
    assert.ok(apiCalls.every((path) => path === "/api/experiences"), apiCalls.join(", "));
    assert.equal(await page.locator("header p[aria-live]").count(), 0, "the pill is omitted when the count cannot load");
  });

  await scenario(
    "experience-list-groups",
    {
      sources: [
        { ...indexedSource("a"), experience_count: 3, evidence_count: 12 },
        { ...indexedSource("d"), status: "draft", active_revision_id: null, latest_approved_revision_id: null, active_version_number: null, latest_approved_version_number: null, latest_draft_revision_id: "d-r1", actions: ["review", "parse"] },
        { ...indexedSource("b"), status: "draft", active_revision_id: null, latest_approved_revision_id: null, active_version_number: null, latest_approved_version_number: null, latest_draft_revision_id: "b-r1", actions: ["review", "parse"] },
        { ...indexedSource("c"), status: "parsing", active_revision_id: null, latest_approved_revision_id: null, active_version_number: null, latest_approved_version_number: null, actions: [] },
      ],
    },
    async ({ newPage }) => {
      const page = await newPage();
      await page.goto(url("/experience"));
      const main = page.locator("main").filter({ visible: true });
      await main.getByRole("heading", { level: 2, name: /^Needs you/ }).waitFor();
      // F18: no summary line repeats the group counts; one primary per page; indexed rows state their content.
      assert.equal(await main.getByText(/need(s)? you ·/).count(), 0, "no summary line");
      const reviews = main.getByRole("link", { name: "Start review" });
      assert.equal(await reviews.count(), 2);
      assert.deepEqual(
        await reviews.evaluateAll((links) => links.map((link) => link.getAttribute("data-variant"))),
        ["primary", "secondary"],
        "only the first Needs you row is primary",
      );
      await main.getByText("3 experiences · 12 evidence").waitFor();
      assert.deepEqual(
        (await main.getByRole("heading", { level: 2 }).allInnerTexts()).map((text) => text.replace(/\s+\d+$/, "")),
        ["Upload experience file", "Needs you", "In progress", "Indexed"],
      );
      const review = main.getByRole("link", { name: "Start review" }).last();
      assert.match((await review.getAttribute("href")) ?? "", /\/experience\/b\?review=1$/, "review opens the workspace directly");
      assert.equal(await main.getByText("Each file is waiting on you.").count(), 1, "one helper per group (F17)");
    },
  );

  await scenario(
    "row-overflow-pinned-on-phones",
    { sources: [indexedSource("a"), { ...indexedSource("b"), status: "draft", active_revision_id: null, latest_approved_revision_id: null, active_version_number: null, latest_approved_version_number: null, latest_draft_revision_id: "b-r1", actions: ["review", "parse"] }], contextOptions: { viewport: { width: 390, height: 844 } } },
    async ({ newPage }) => {
      // F19: the row's overflow button sits top-right beside the name, never on a line of its own.
      const page = await newPage();
      await page.goto(url("/experience"));
      const rows = page.locator("main").filter({ visible: true }).locator("li:has(a[href^='/experience/'])");
      await rows.first().waitFor();
      for (const row of await rows.all()) {
        const menu = row.getByRole("button", { name: /^More actions for/ });
        const [menuBox, nameBox] = await Promise.all([menu.boundingBox(), row.locator("a").first().boundingBox()]);
        assert.ok(menuBox.y < nameBox.y + nameBox.height, "overflow on the name's line");
        assert.ok(menuBox.x > nameBox.x + nameBox.width, "overflow right of the name");
      }
    },
  );

  // F27: at 1440 px every page's column has matching left and right margins.
  await scenario("centred-column", { contextOptions: { viewport: { width: 1440, height: 900 } } }, async ({ newPage }) => {
    const page = await newPage();
    for (const path of ["/", "/experience", "/settings", "/help"]) {
      await page.goto(url(path));
      const heading = page.getByRole("heading", { level: 1 }).first();
      await heading.waitFor();
      const box = await heading.evaluate((element) => element.closest("header")?.getBoundingClientRect().toJSON());
      const width = await page.evaluate(() => document.documentElement.clientWidth);
      assert.ok(Math.abs(box.left - (width - box.right)) <= 2, `${path}: margins ${box.left} and ${width - box.right}`);
    }
  });

  await scenario("experience-links-to-help", { sources: [indexedSource("a")] }, async ({ newPage }) => {
    const page = await newPage();
    await page.goto(url("/experience"));
    await page.getByRole("heading", { level: 1, name: "Experience" }).waitFor();
    assert.equal(await page.getByText("Text is pulled out and frozen as the source of every citation.").count(), 0);
    // F5: the list's link to Help has its own name, so no two links share a label.
    assert.equal(await page.getByRole("link", { name: "How it works", exact: true }).count(), 0);
    await visibleMain(page).getByRole("link", { name: "How review works", exact: true }).click();
    await page.waitForURL(url("/help#experience"));
    await page.getByRole("heading", { name: "Experience", level: 2 }).waitFor();
  });

  // F17: three uploads, Process all runs them one at a time, Stop leaves the rest untouched; Index all approved.
  {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const unexpected = [];
    const pageErrors = [];
    const calls = [];
    const state = new Map();
    let uploads = 0;
    let releaseExtract = () => {};
    const source = (id) => ({
      ...indexedSource(id),
      file_name: `Batch ${id}.docx`,
      status: state.get(id) ?? "uploaded",
      active_revision_id: null,
      active_version_number: null,
      latest_approved_revision_id: id.startsWith("ok") ? `${id}-r1` : null,
      latest_approved_version_number: id.startsWith("ok") ? 1 : null,
      actions: (state.get(id) ?? "uploaded") === "uploaded" ? ["extract"] : state.get(id) === "approved" ? ["index"] : [],
    });
    state.set("ok1", "approved");
    state.set("ok2", "approved");
    await context.route("**/*", async (route) => {
      const request = route.request();
      const u = new URL(request.url());
      if (u.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!u.pathname.startsWith("/api/")) return route.continue();
      const method = request.method();
      if (u.pathname === "/api/experiences" && method === "GET") return route.fulfill({ json: { sources: [...state.keys()].map(source) } });
      if (u.pathname === "/api/experiences" && method === "POST") {
        uploads += 1;
        const id = `f${uploads}`;
        state.set(id, "uploaded");
        return route.fulfill({ status: 201, json: { source: { id, status: "uploaded" }, next_action: "extract" } });
      }
      const match = u.pathname.match(/^\/api\/experiences\/([^/]+)(?:\/(\w+))?$/);
      if (match) {
        const [, id, action] = match;
        if (!action && method === "GET") return route.fulfill({ json: { source: source(id) } });
        calls.push(`${action} ${id}`);
        if (action === "extract") {
          // The first file's extract waits until the test has pressed Stop.
          if (id === "f1") await new Promise((resolve) => (releaseExtract = resolve));
          state.set(id, "extracted");
          return route.fulfill({ json: { source: { id, status: "extracted" } } });
        }
        if (action === "parse") {
          state.set(id, "draft");
          return route.fulfill({ json: { source: { id, status: "draft" } } });
        }
        if (action === "index") {
          state.set(id, "indexed");
          return route.fulfill({ json: { status: "indexed", progress: { remaining_chunks: 0 } } });
        }
      }
      unexpected.push(`${method} ${request.url()}`);
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(url("/experience"));
    const docx = (name) => ({ name, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("PK") });
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Browse files" }).click();
    await (await chooser).setFiles([docx("Batch f1.docx"), docx("Batch f2.docx"), docx("Batch f3.docx")]);
    await page.getByRole("button", { name: "Process all" }).click();
    const processing = page.getByRole("region", { name: "Processing" });
    await processing.getByText("Extracting…").waitFor();
    // Leaving mid-run asks first.
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Help", exact: true }).click();
    await page.getByText("Leave while files are processing?").waitFor();
    await page.getByRole("button", { name: "Stay" }).click();
    await processing.getByRole("button", { name: "Stop" }).click();
    releaseExtract();
    await processing.getByText("Not started").first().waitFor();
    await processing.getByRole("button", { name: /Stop/ }).waitFor({ state: "detached" });
    assert.deepEqual(calls, ["extract f1", "parse f1"], "the running file finishes, no later file starts");
    assert.equal(await processing.getByText("Not started").count(), 2);
    // Index all approved runs the index sequence for each approved file in turn.
    calls.length = 0;
    // F18: Index all sits on the Needs you heading row, not in a card of its own.
    const indexAll = page.getByRole("button", { name: "Index all 2 approved" });
    assert.equal(await indexAll.evaluate((element) => Boolean(element.parentElement?.querySelector("h2"))), true, "beside the group heading");
    await indexAll.click();
    await page.getByRole("region", { name: "Indexing" }).getByText("Done").nth(1).waitFor();
    assert.deepEqual(calls, ["index ok1", "index ok2"]);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "batch: no real or unmocked request may escape");
    reports.push({ scenario: "batch-process-and-index", status: "PASS" });
    await context.close();
  }

  // F2: "Upload new version" swaps the file under the same source; the list never gains a second row.
  {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const unexpected = [];
    const pageErrors = [];
    const posts = [];
    let swapped = false;
    const summary = () => ({
      ...indexedSource("cv"),
      file_name: swapped ? "CV 2026.pdf" : "CV 2025.pdf",
      file_type: "application/pdf",
      file_size: 2048,
      status: swapped ? "uploaded" : "indexed",
      actions: swapped ? ["extract"] : ["review", "parse"],
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    });
    await context.route("**/*", async (route) => {
      const request = route.request();
      const u = new URL(request.url());
      if (u.origin !== base.origin) {
        unexpected.push(request.url());
        return route.abort();
      }
      if (!u.pathname.startsWith("/api/")) return route.continue();
      if (u.pathname === "/api/resume-tailor" && request.method() === "GET") return route.fulfill({ json: { enabled: false } });
      if (u.pathname === "/api/interviews" && request.method() === "GET") return route.fulfill({ json: { interviews: [] } });
      if (u.pathname === "/api/experiences" && request.method() === "GET") return route.fulfill({ json: { sources: [summary()] } });
      if (u.pathname === "/api/experiences/cv/version" && request.method() === "POST") {
        posts.push(u.pathname);
        if (posts.length === 1) {
          return route.fulfill({ status: 409, json: { error: { code: "duplicate-source", message: "Duplicate.", details: { source_id: "other", file_name: "Old notes.pdf" } } } });
        }
        swapped = true;
        return route.fulfill({ json: { source: { id: "cv", status: "uploaded" }, next_action: "extract" } });
      }
      if (u.pathname === "/api/experiences/cv" && request.method() === "GET") {
        return route.fulfill({
          json: {
            source: summary(),
            latest_extraction: null,
            latest_revision: null,
            revisions: [],
            approved_versions: [{ id: "cv-r1", version_number: 1, approved_at: "2026-12-01T00:00:00.000Z", status: "indexed" }],
          },
        });
      }
      if (u.pathname === "/api/experiences/cv/extract" && request.method() === "POST") {
        // Keep the source at "uploaded" so the page's helper can be read.
        return route.fulfill({ status: 409, json: { error: { code: "execution-conflict", message: "Synthetic: extraction not run." } } });
      }
      unexpected.push(`${request.method()} ${request.url()}`);
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.goto(url("/experience"));
    const pdf = { name: "CV 2026.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") };
    const choose = async () => {
      await page.getByRole("button", { name: "More actions for CV 2025.pdf" }).click();
      const chooser = page.waitForEvent("filechooser");
      await page.getByRole("menuitem", { name: "Upload new version" }).click();
      await (await chooser).setFiles(pdf);
    };
    await choose();
    await page.getByText("This file is already uploaded as Old notes.pdf.").waitFor();
    assert.equal(await page.getByRole("link", { name: "Open it" }).getAttribute("href"), "/experience/other");
    await choose();
    await page.waitForURL(/\/experience\/cv$/);
    await page.getByText("Version 1 stays searchable until this version is indexed.").first().waitFor();
    await page.goto(url("/experience"));
    await page.getByText("CV 2026.pdf").first().waitFor();
    assert.equal(await page.locator("li").filter({ hasText: /CV 202[56]\.pdf/ }).count(), 1, "one row for the file, not two");
    assert.equal(posts.length, 2);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpected, [], "new-version: no real or unmocked request may escape");
    reports.push({ scenario: "upload-new-version", status: "PASS" });
    await context.close();
  }

  console.log(JSON.stringify({ status: "PASS", checks: reports }, null, 2));
} finally {
  await browser.close();
}
