import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { GEO_ASN_FILE, GEO_COUNTRY_FILE, createGeoLookup } from "./demoGeo";

// A minimal MaxMind DB writer (IPv4 tree, 24-bit records), enough to build small fixtures in the format the DB-IP
// Lite databases use. Spec: https://maxmind.github.io/MaxMind-DB/
type MmdbValue = string | number | MmdbValue[] | { [key: string]: MmdbValue };

function control(type: number, size: number): Buffer {
  const bytes: number[] = [];
  const first = type <= 7 ? type << 5 : 0;
  const extended = type > 7 ? [type - 7] : [];
  if (size < 29) bytes.push(first | size, ...extended);
  else if (size < 285) bytes.push(first | 29, ...extended, size - 29);
  else bytes.push(first | 30, ...extended, (size - 285) >> 8, (size - 285) & 0xff);
  return Buffer.from(bytes);
}

function encode(value: MmdbValue): Buffer {
  if (typeof value === "string") {
    const bytes = Buffer.from(value, "utf8");
    return Buffer.concat([control(2, bytes.length), bytes]);
  }
  if (typeof value === "number") {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32BE(value);
    return Buffer.concat([control(6, 4), bytes]);
  }
  if (Array.isArray(value)) return Buffer.concat([control(11, value.length), ...value.map(encode)]);
  const entries = Object.entries(value);
  return Buffer.concat([control(7, entries.length), ...entries.flatMap(([key, item]) => [encode(key), encode(item)])]);
}

function buildMmdb(databaseType: string, networks: Array<[string, MmdbValue]>): Buffer {
  type Record = number | { data: number } | null;
  const nodes: Array<[Record, Record]> = [[null, null]];
  const data: Buffer[] = [];
  let dataSize = 0;
  for (const [cidr, value] of networks) {
    const [address, length] = cidr.split("/");
    const bits = address.split(".").reduce((sum, octet) => (sum << 8) + Number(octet), 0) >>> 0;
    const encoded = encode(value);
    const pointer = { data: dataSize };
    data.push(encoded);
    dataSize += encoded.length;
    let node = 0;
    for (let depth = 0; depth < Number(length); depth++) {
      const bit = (bits >>> (31 - depth)) & 1;
      if (depth === Number(length) - 1) {
        nodes[node][bit] = pointer;
      } else {
        let next = nodes[node][bit];
        if (typeof next !== "number") {
          nodes.push([null, null]);
          next = nodes.length - 1;
          nodes[node][bit] = next;
        }
        node = next;
      }
    }
  }
  const nodeCount = nodes.length;
  const tree = Buffer.alloc(nodeCount * 6);
  const recordValue = (record: Record) =>
    record === null ? nodeCount : typeof record === "number" ? record : nodeCount + 16 + record.data;
  nodes.forEach(([left, right], index) => {
    tree.writeUIntBE(recordValue(left), index * 6, 3);
    tree.writeUIntBE(recordValue(right), index * 6 + 3, 3);
  });
  const metadata = encode({
    binary_format_major_version: 2,
    binary_format_minor_version: 0,
    build_epoch: 1766275200,
    database_type: databaseType,
    description: { en: "test fixture" },
    ip_version: 4,
    languages: ["en"],
    node_count: nodeCount,
    record_size: 24,
  });
  return Buffer.concat([
    tree,
    Buffer.alloc(16),
    ...data,
    Buffer.from("ABCDEF4D61784D696E642E636F6D", "hex"),
    metadata,
  ]);
}

const directory = mkdtempSync(path.join(tmpdir(), "demo-geo-"));
writeFileSync(
  path.join(directory, GEO_COUNTRY_FILE),
  buildMmdb("DBIP-Country-Lite", [
    ["203.0.113.0/24", { country: { iso_code: "SG", names: { en: "Singapore" } } }],
    ["198.51.100.0/24", { country: { iso_code: "AU" } }],
  ]),
);
writeFileSync(
  path.join(directory, GEO_ASN_FILE),
  buildMmdb("DBIP-ASN-Lite", [
    ["203.0.113.0/24", { autonomous_system_number: 9506, autonomous_system_organization: "Singtel Fibre Broadband" }],
  ]),
);
after(() => rmSync(directory, { recursive: true, force: true }));

describe("geo lookup", () => {
  it("finds the country and network owner", () => {
    const lookup = createGeoLookup(directory);
    assert.deepEqual(lookup("203.0.113.42"), { country: "SG", network: "Singtel Fibre Broadband" });
  });

  it("reads a detail it cannot find as unknown", () => {
    const lookup = createGeoLookup(directory);
    assert.deepEqual(lookup("198.51.100.1"), { country: "AU", network: "unknown" });
    assert.deepEqual(lookup("192.0.2.1"), { country: "unknown", network: "unknown" });
  });

  it("reads a missing address, an IPv6 address in an IPv4 database or a bad address as unknown", () => {
    const lookup = createGeoLookup(directory);
    assert.deepEqual(lookup(null), { country: "unknown", network: "unknown" });
    assert.deepEqual(lookup("2001:db8::1"), { country: "unknown", network: "unknown" });
    assert.deepEqual(lookup("not-an-ip"), { country: "unknown", network: "unknown" });
  });

  it("reads everything as unknown when the database files are missing", () => {
    const lookup = createGeoLookup(path.join(directory, "missing"));
    assert.deepEqual(lookup("203.0.113.42"), { country: "unknown", network: "unknown" });
  });

  it("never returns the address", () => {
    const lookup = createGeoLookup(directory);
    assert.doesNotMatch(JSON.stringify(lookup("203.0.113.42")), /203\.0\.113/);
  });
});
