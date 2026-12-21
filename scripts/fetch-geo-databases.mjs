// Downloads the DB-IP Lite country and ASN databases (CC BY 4.0, https://db-ip.com) that the demo uses to store a
// visitor's country and network owner without storing their IP address (add-demo-analytics, design D4). Run by the
// image build; tries the current month's release, then the previous month's. A failed download only warns: the build
// carries on and the demo stores `unknown` until the next deploy. The output directory is always created, so the
// runtime stage can copy it either way.
//
//   node scripts/fetch-geo-databases.mjs [output-directory]     (default: data/geo)
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const DATABASES = [
  ["dbip-country-lite", "dbip-country-lite.mmdb"],
  ["dbip-asn-lite", "dbip-asn-lite.mmdb"],
];

function months(now = new Date()) {
  const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return [current, previous].map((date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`);
}

async function download(name) {
  const errors = [];
  for (const month of months()) {
    const url = `https://download.db-ip.com/free/${name}-${month}.mmdb.gz`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = gunzipSync(Buffer.from(await response.arrayBuffer()));
      // Every MaxMind DB ends with its metadata, introduced by this marker.
      if (!bytes.includes(Buffer.from("ABCDEF4D61784D696E642E636F6D", "hex"))) throw new Error("not a MaxMind DB file");
      return { month, bytes };
    } catch (error) {
      errors.push(`${month}: ${error.message}`);
    }
  }
  throw new Error(errors.join("; "));
}

async function main() {
  const directory = path.resolve(process.argv[2] ?? path.join("data", "geo"));
  mkdirSync(directory, { recursive: true });
  for (const [name, file] of DATABASES) {
    try {
      const { month, bytes } = await download(name);
      writeFileSync(path.join(directory, file), bytes);
      console.log(`geo: ${file} from the ${month} release (${bytes.length} bytes)`);
    } catch (error) {
      console.warn(`geo: WARNING: ${name} could not be downloaded (${error.message}); demo visits will store unknown`);
    }
  }
}

await main();
