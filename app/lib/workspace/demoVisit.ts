/**
 * The details stored with a demo visit (add-demo-analytics, design D2, D5, D6): where the visitor came from and a
 * coarse description of their device. Worked out in the proxy from the page load that creates the workspace; the full
 * user-agent string, the referrer URL and the IP address are never stored.
 */
import { isIP } from "node:net";

export type DemoDevice = "phone" | "tablet" | "desktop" | "unknown";

export interface DemoVisitorDevice {
  device: DemoDevice;
  os: string;
  browser: string;
}

/** What the proxy passes to `ensure_demo_workspace` for a new workspace. */
export interface DemoVisit extends DemoVisitorDevice {
  source: string;
  country: string;
  network: string;
}

export const UNKNOWN = "unknown";

const OPERATING_SYSTEMS: Array<[RegExp, string]> = [
  [/iPhone|iPod/, "iOS"],
  [/iPad/, "iPadOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Macintosh|Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

const DESKTOP_SYSTEMS = new Set(["Windows", "ChromeOS", "macOS", "Linux"]);

// Order matters: in-app and Chromium-based browsers also carry the Chrome and Safari tokens.
const BROWSERS: Array<[RegExp, string]> = [
  [/LinkedInApp/, "LinkedIn"],
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Version\/[\d.]+.*Safari\//, "Safari"],
];

function firstMatch(userAgent: string, table: Array<[RegExp, string]>) {
  return table.find(([pattern]) => pattern.test(userAgent))?.[1] ?? UNKNOWN;
}

/** Device class, operating system family and browser family; `unknown` for what cannot be told. */
export function parseUserAgent(userAgent: string | null | undefined): DemoVisitorDevice {
  const agent = (userAgent ?? "").trim();
  if (!agent) return { device: UNKNOWN, os: UNKNOWN, browser: UNKNOWN };
  const os = firstMatch(agent, OPERATING_SYSTEMS);
  let device: DemoDevice;
  if (/iPhone|iPod/.test(agent)) device = "phone";
  else if (/iPad/.test(agent)) device = "tablet";
  else if (/Android/.test(agent)) device = /Mobile/.test(agent) ? "phone" : "tablet";
  else device = DESKTOP_SYSTEMS.has(os) ? "desktop" : UNKNOWN;
  return { device, os, browser: firstMatch(agent, BROWSERS) };
}

const MAX_REF_LENGTH = 40;

/** A `ref` tag in lower case, keeping letters, digits and hyphens, at most 40 characters; null when nothing is left. */
export function normalizeRef(value: string | null | undefined): string | null {
  const ref = (value ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, MAX_REF_LENGTH);
  return ref || null;
}

/** Referrers from the same site, including its mobile apps and link shorteners, under one name. */
const REFERRER_ALIASES: Record<string, string> = {
  "lnkd.in": "linkedin.com",
  "com.linkedin.android": "linkedin.com",
  "linkedin.android": "linkedin.com",
  "t.co": "x.com",
  "twitter.com": "x.com",
};

function siteHost(host: string) {
  return host.toLowerCase().replace(/\.$/, "").replace(/^(www|m|l)\./, "");
}

/** The referring site's host name, or null when there is none, it cannot be read, or it is the demo itself. */
export function referrerSource(referrer: string | null | undefined, demoHost: string): string | null {
  if (!referrer) return null;
  let host: string;
  try {
    host = new URL(referrer).hostname;
  } catch {
    return null;
  }
  if (!host) return null;
  const site = siteHost(host);
  if (site === siteHost(demoHost)) return null;
  return REFERRER_ALIASES[site] ?? site;
}

/** Design D6: the `ref` tag, otherwise the referring site, otherwise `direct`. */
export function resolveSource(url: URL, referrer: string | null | undefined): string {
  return normalizeRef(url.searchParams.get("ref")) ?? referrerSource(referrer, url.hostname) ?? "direct";
}

/**
 * The connecting client's address. Cloud Run's front end appends it to X-Forwarded-For, so it is the right-hand
 * entry; anything to its left is whatever the client sent. Returns null for a missing or malformed header.
 */
export function clientAddress(forwardedFor: string | null | undefined): string | null {
  const last = (forwardedFor ?? "").split(",").pop()?.trim() ?? "";
  const address = last.replace(/^\[(.*)\]$/, "$1");
  return isIP(address) ? address : null;
}
