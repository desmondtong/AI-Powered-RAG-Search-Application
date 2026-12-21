import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientAddress, normalizeRef, parseUserAgent, resolveSource } from "./demoVisit";

const AGENTS = {
  // The iPhone visitor in the demo service's request logs.
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  androidPhone:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  samsungPhone:
    "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15",
  macFirefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
  linkedInIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.31.1449",
  linkedInAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 [LinkedInApp]/4.1.1023",
  chromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
};

describe("user-agent parsing", () => {
  const cases: Array<[keyof typeof AGENTS, string, string, string]> = [
    ["iphoneSafari", "phone", "iOS", "Safari"],
    ["ipad", "tablet", "iPadOS", "Safari"],
    ["androidPhone", "phone", "Android", "Chrome"],
    ["androidTablet", "tablet", "Android", "Chrome"],
    ["samsungPhone", "phone", "Android", "Samsung Internet"],
    ["windowsChrome", "desktop", "Windows", "Chrome"],
    ["windowsEdge", "desktop", "Windows", "Edge"],
    ["macSafari", "desktop", "macOS", "Safari"],
    ["macFirefox", "desktop", "macOS", "Firefox"],
    ["linkedInIos", "phone", "iOS", "LinkedIn"],
    ["linkedInAndroid", "phone", "Android", "LinkedIn"],
    ["chromebook", "desktop", "ChromeOS", "Chrome"],
  ];
  for (const [name, device, os, browser] of cases) {
    it(`reads ${name}`, () => {
      assert.deepEqual(parseUserAgent(AGENTS[name]), { device, os, browser });
    });
  }

  it("stores unknown for an empty or unrecognized user agent", () => {
    assert.deepEqual(parseUserAgent(""), { device: "unknown", os: "unknown", browser: "unknown" });
    assert.deepEqual(parseUserAgent(null), { device: "unknown", os: "unknown", browser: "unknown" });
    assert.deepEqual(parseUserAgent("SomethingElse/1.0"), { device: "unknown", os: "unknown", browser: "unknown" });
  });
});

describe("visit source", () => {
  const at = (query = "") => new URL(`https://jd-fit-demo.example.run.app/${query}`);

  it("uses a tagged link's ref, normalized", () => {
    assert.equal(resolveSource(at("?ref=grab-swe"), "https://www.linkedin.com/"), "grab-swe");
    assert.equal(resolveSource(at("?ref=Grab-SWE"), null), "grab-swe");
    assert.equal(resolveSource(at("?ref=%3Cscript%3E"), null), "script");
    assert.equal(normalizeRef("x".repeat(60)), "x".repeat(40));
  });

  it("treats a ref with nothing usable as absent", () => {
    assert.equal(resolveSource(at("?ref=%25%25%25"), null), "direct");
    assert.equal(resolveSource(at("?ref="), "https://www.linkedin.com/feed/"), "linkedin.com");
  });

  it("names the referring site, with LinkedIn's web, app and shortener under one name", () => {
    assert.equal(resolveSource(at(), "https://www.linkedin.com/"), "linkedin.com");
    assert.equal(resolveSource(at(), "https://m.linkedin.com/"), "linkedin.com");
    assert.equal(resolveSource(at(), "android-app://com.linkedin.android/"), "linkedin.com");
    assert.equal(resolveSource(at(), "https://lnkd.in/abc123"), "linkedin.com");
    assert.equal(resolveSource(at(), "https://t.co/xyz"), "x.com");
    assert.equal(resolveSource(at(), "https://l.facebook.com/"), "facebook.com");
    assert.equal(resolveSource(at(), "https://mail.google.com/"), "mail.google.com");
  });

  it("ignores the demo's own host and unreadable referrers", () => {
    assert.equal(resolveSource(at(), "https://jd-fit-demo.example.run.app/experience"), "direct");
    assert.equal(resolveSource(at(), "not a url"), "direct");
  });

  it("is direct with no tag and no referrer", () => {
    assert.equal(resolveSource(at(), null), "direct");
    assert.equal(resolveSource(at(), ""), "direct");
  });
});

describe("client address", () => {
  it("takes the right-hand entry of X-Forwarded-For", () => {
    assert.equal(clientAddress("203.0.113.9"), "203.0.113.9");
    assert.equal(clientAddress("10.0.0.1, 198.51.100.7"), "198.51.100.7");
    assert.equal(clientAddress("1.2.3.4,2001:db8::1"), "2001:db8::1");
  });

  it("returns null for a missing or malformed header", () => {
    assert.equal(clientAddress(null), null);
    assert.equal(clientAddress(""), null);
    assert.equal(clientAddress("203.0.113.9, not-an-ip"), null);
    assert.equal(clientAddress("unknown"), null);
  });
});
