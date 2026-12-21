/**
 * Country and network owner for a visitor's IP address (add-demo-analytics, design D3, D4), looked up offline in the
 * DB-IP Lite country and ASN databases (CC BY 4.0) that the image build downloads to `data/geo/`. The address never
 * leaves this module: it is not returned, logged or sent anywhere. Missing files or a failed lookup read as `unknown`,
 * which keeps local development working without the databases.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Reader, type AsnResponse, type CountryResponse } from "mmdb-lib";
import { UNKNOWN } from "./demoVisit";

export const GEO_COUNTRY_FILE = "dbip-country-lite.mmdb";
export const GEO_ASN_FILE = "dbip-asn-lite.mmdb";

export interface GeoDetails {
  country: string;
  network: string;
}

export type GeoLookup = (address: string | null) => GeoDetails;

function openReader<T extends CountryResponse | AsnResponse>(file: string): Reader<T> | null {
  try {
    return new Reader<T>(readFileSync(file));
  } catch {
    return null;
  }
}

function clean(value: unknown, max: number) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : UNKNOWN;
}

/** A lookup over the databases in `directory`, each opened once, on first use. */
export function createGeoLookup(directory: string): GeoLookup {
  let readers: { country: Reader<CountryResponse> | null; asn: Reader<AsnResponse> | null } | null = null;
  return (address) => {
    readers ??= {
      country: openReader<CountryResponse>(path.join(directory, GEO_COUNTRY_FILE)),
      asn: openReader<AsnResponse>(path.join(directory, GEO_ASN_FILE)),
    };
    if (!address) return { country: UNKNOWN, network: UNKNOWN };
    let country: string = UNKNOWN;
    let network: string = UNKNOWN;
    try {
      country = clean(readers.country?.get(address)?.country?.iso_code, 16);
    } catch {
      // An address the database cannot read stays unknown.
    }
    try {
      network = clean(readers.asn?.get(address)?.autonomous_system_organization, 120);
    } catch {
      // As above.
    }
    return { country, network };
  };
}

let defaultLookup: GeoLookup | null = null;

/** The lookup over `data/geo/` in the working directory (`/app` in the image). */
export function lookupGeo(address: string | null): GeoDetails {
  defaultLookup ??= createGeoLookup(path.join(process.cwd(), "data", "geo"));
  return defaultLookup(address);
}
