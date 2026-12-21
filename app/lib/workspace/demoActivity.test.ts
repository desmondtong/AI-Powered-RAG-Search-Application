import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import ActivityView from "../../activity/ActivityView";
import { proxy } from "../../../proxy";
import { ACTIVITY_PAGE } from "../experience/workspace/copy";
import { activitySettings, formatBytes, parseActivityRange, percentOf, readDemoActivity, type DemoActivity } from "./demoActivity";

const SAMPLE: DemoActivity = {
  days: 30,
  totals: { visitors: 4, fit_check_visitors: 2, own_file_visitors: 1, signin_refusals: 3 },
  sources: [
    { source: "linkedin.com", visitors: 2, fit_check_visitors: 2, own_file_visitors: 1, latest_visit: "2026-12-20T09:15:00Z" },
    { source: "direct", visitors: 2, fit_check_visitors: 0, own_file_visitors: 0, latest_visit: "2026-12-19T03:00:00Z" },
  ],
  funnel: { opened: 4, fit_check: 2, uploaded: 1, indexed: 1, fit_check_after_index: 1 },
  health: {
    signin_refusals: 3,
    quota_refusals: 1,
    cap_refusals: 0,
    errors: 2,
    model_calls_today: 12,
    daily_cap: 300,
    storage_used_bytes: 5 * 1024 * 1024,
    storage_limit_bytes: 1024 ** 3,
  },
  latest: [
    {
      created_at: "2026-12-21T01:00:00Z",
      source: "test-local",
      device: "desktop",
      os: "macOS",
      browser: "Chrome",
      country: "SG",
      network: "M1 Limited",
      furthest_step: "fit_check",
      is_test: true,
    },
    {
      created_at: "2026-12-20T09:15:00Z",
      source: "linkedin.com",
      device: "phone",
      os: "iOS",
      browser: "Safari",
      country: "SG",
      network: "Singtel",
      furthest_step: "indexed",
      is_test: false,
    },
  ],
};

const EMPTY: DemoActivity = {
  days: 7,
  totals: { visitors: 0, fit_check_visitors: 0, own_file_visitors: 0, signin_refusals: 0 },
  sources: [],
  funnel: { opened: 0, fit_check: 0, uploaded: 0, indexed: 0, fit_check_after_index: 0 },
  health: {
    signin_refusals: 0,
    quota_refusals: 0,
    cap_refusals: 0,
    errors: 0,
    model_calls_today: 0,
    daily_cap: 300,
    storage_used_bytes: 0,
    storage_limit_bytes: 1024 ** 3,
  },
  latest: [],
};

function text(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
}

describe("activity range", () => {
  it("accepts 7, 30 and 90 days and defaults to 30", () => {
    assert.equal(parseActivityRange("7"), 7);
    assert.equal(parseActivityRange("30"), 30);
    assert.equal(parseActivityRange("90"), 90);
    assert.equal(parseActivityRange(["90", "7"]), 90);
    for (const value of [undefined, "", "14", "365", "-7", "7.5", "abc"]) assert.equal(parseActivityRange(value), 30, String(value));
  });
});

describe("activity settings and RPC", () => {
  it("uses DEMO_DAILY_CAP and DEMO_STORAGE_LIMIT_BYTES, defaulting to 300 and 1 GiB", () => {
    assert.deepEqual(activitySettings({}), { dailyCap: 300, storageLimitBytes: 1024 ** 3 });
    assert.deepEqual(activitySettings({ DEMO_DAILY_CAP: "50", DEMO_STORAGE_LIMIT_BYTES: "500000000" }), {
      dailyCap: 50,
      storageLimitBytes: 500000000,
    });
    assert.deepEqual(activitySettings({ DEMO_DAILY_CAP: "lots" }), { dailyCap: 300, storageLimitBytes: 1024 ** 3 });
  });

  it("reads one RPC with the range and limits, and fails loudly on an error", async () => {
    const calls: Array<[string, Record<string, unknown>]> = [];
    const client = { rpc: async (fn: string, args: Record<string, unknown>) => (calls.push([fn, args]), { data: SAMPLE, error: null }) };
    assert.equal(await readDemoActivity(client, 90, { DEMO_DAILY_CAP: "120" }), SAMPLE);
    assert.deepEqual(calls, [["read_demo_activity", { p_days: 90, p_daily_cap: 120, p_storage_limit_bytes: 1024 ** 3 }]]);
    const failing = { rpc: async () => ({ data: null, error: { message: "permission denied" } }) };
    await assert.rejects(readDemoActivity(failing, 30, {}), /permission denied/);
  });

  it("formats shares and sizes", () => {
    assert.equal(percentOf(1, 4), 25);
    assert.equal(percentOf(3, 0), 0);
    assert.equal(formatBytes(1024 ** 3), "1 GB");
    assert.equal(formatBytes(5 * 1024 * 1024), "5.0 MB");
    assert.equal(formatBytes(0), "0 B");
  });
});

describe("activity page rendering", () => {
  it("renders totals, sources, funnel, health, latest visits with tests marked, the reminder and the attribution", () => {
    const html = renderToStaticMarkup(createElement(ActivityView, { activity: SAMPLE }));
    const page = text(html);
    assert.match(page, /Last 30 days/);
    assert.match(html, /href="\/activity\?days=30" aria-current="page"/);
    assert.match(html, /href="\/activity\?days=7"/);
    assert.match(page, /Visitors 4 Tried a fit check 2 Used their own file 1 Turned away 3/);
    assert.match(page, /linkedin\.com 2 2 1 20 Dec 2026, 09:15 UTC/);
    assert.match(page, /Opened the demo 4 \(100%\)/);
    assert.match(page, /Fit check after an index 1 \(25%\)/);
    assert.match(html, /style="width:25%"/);
    assert.match(page, /Model calls today 12 of 300/);
    assert.match(page, /Demo storage 5\.0 MB of 1 GB/);
    assert.match(page, /Quota refusals 1/);
    assert.match(page, /Server errors 2/);
    assert.match(page, /test-local Test desktop macOS Chrome SG M1 Limited Fit check/);
    assert.equal((html.match(/data-test-visit="true"/g) ?? []).length, 1, "only the test visit is marked");
    assert.match(page, /linkedin\.com phone iOS Safari SG Singtel Indexed/);
    assert.match(page, /\?ref=test/);
    assert.match(html, /<a href="https:\/\/db-ip\.com"[^>]*>DB-IP<\/a>/);
    assert.doesNotMatch(page, /No demo visits/);
  });

  it("renders the empty state with zero health counts", () => {
    const html = renderToStaticMarkup(createElement(ActivityView, { activity: EMPTY }));
    const page = text(html);
    assert.match(page, new RegExp(ACTIVITY_PAGE.empty(7)));
    assert.match(page, /Refused sign-ins 0 Quota refusals 0 Daily-cap refusals 0 Server errors 0 Model calls today 0 of 300/);
    assert.doesNotMatch(page, /Visits by source|Latest visits|Progress/);
    assert.match(html, /db-ip\.com/);
  });
});

describe("activity page on the demo service", () => {
  it("is answered with not found before any session is started", async () => {
    const previous = process.env.PUBLIC_DEMO;
    process.env.PUBLIC_DEMO = "true";
    try {
      for (const path of ["/activity", "/activity?days=7", "/activity/anything"]) {
        const response = await proxy(new NextRequest(`https://demo.example${path}`, { headers: { accept: "text/html", "sec-fetch-dest": "document" } }));
        assert.equal(response.status, 404, path);
        assert.equal(response.headers.get("set-cookie"), null, `${path}: no session is started`);
      }
    } finally {
      if (previous === undefined) delete process.env.PUBLIC_DEMO;
      else process.env.PUBLIC_DEMO = previous;
    }
  });

  it("is left alone on the owner service", async () => {
    const previous = process.env.PUBLIC_DEMO;
    delete process.env.PUBLIC_DEMO;
    try {
      const response = await proxy(new NextRequest("https://owner.example/activity"));
      assert.equal(response.headers.get("x-middleware-next"), "1");
    } finally {
      if (previous !== undefined) process.env.PUBLIC_DEMO = previous;
    }
  });
});
