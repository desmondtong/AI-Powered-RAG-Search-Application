import { NEW_VERSION } from "./copy";
import { readApiErrorCode, readApiErrorMessage } from "./types";

export type NewVersionResult =
  | { ok: true }
  | { ok: false; message: string; duplicate: { id: string; name: string } | null };

/** Reads the new-version endpoint's answer into what the page shows (design D2). Pure, so it is unit-tested. */
export function readNewVersionResponse(ok: boolean, data: unknown): NewVersionResult {
  if (ok) return { ok: true };
  const code = readApiErrorCode(data);
  if (code === "same-file") return { ok: false, message: NEW_VERSION.sameFile, duplicate: null };
  const details = (data as { error?: { details?: { source_id?: unknown; file_name?: unknown } } } | null)?.error?.details;
  if (code === "duplicate-source" && typeof details?.source_id === "string") {
    const name = typeof details.file_name === "string" ? details.file_name : "another file";
    return { ok: false, message: NEW_VERSION.duplicate(name), duplicate: { id: details.source_id, name } };
  }
  return { ok: false, message: readApiErrorMessage(data, NEW_VERSION.failed), duplicate: null };
}

/** `POST /api/experiences/[id]/version` with one file. */
export async function postNewVersion(sourceId: string, file: File): Promise<NewVersionResult> {
  try {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch(`/api/experiences/${sourceId}/version`, { method: "POST", body });
    const data = await response.json().catch(() => null);
    return readNewVersionResponse(response.ok, data);
  } catch {
    return { ok: false, message: NEW_VERSION.failed, duplicate: null };
  }
}
