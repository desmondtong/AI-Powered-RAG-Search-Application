/** `GET` and `POST /api/resume-tailor` (design D9). Options are injectable for tests; the route file passes none. */
import { NextResponse } from "next/server";
import { ExperienceApiError, assertSameOriginMutation, assertTrustedReadBoundary } from "../experience/apiRoutes";
import { WorkspaceRequestError, demoQuotaGuard, resolveWorkspaceContext, withDemoErrorRecording, type WorkspaceContext } from "../workspace";
import { RESUME_TAILOR_MAX_REQUEST_BYTES, resumeTailorEnabled } from "./config";
import { ResumeTailorError, parseTailorRequest } from "./contracts";
import { tailorResume, type TailorOptions } from "./index";

export interface ResumeTailorRouteOptions {
  workspace?: WorkspaceContext;
  enabled?: () => boolean;
  tailoring?: Partial<TailorOptions>;
}

/** Unknown errors are reported generically: their messages can hold evidence or internal details. */
function errorResponse(error: unknown) {
  if (error instanceof ResumeTailorError || error instanceof WorkspaceRequestError || error instanceof ExperienceApiError) {
    if (error.status >= 500) console.error("Tailoring request failed:", error.code);
    const details = Object.keys(error.details).length > 0 ? { details: error.details } : {};
    const retryable = error instanceof ResumeTailorError && error.retryable;
    return NextResponse.json({ error: { code: error.code, message: error.message, retryable, ...details } }, { status: error.status });
  }
  console.error("Tailoring request failed: unexpected error");
  return NextResponse.json({ error: { code: "tailoring-failed", message: "Drafting bullets failed. Try again.", retryable: true } }, { status: 500 });
}

async function respond(work: () => Promise<Response>) {
  try {
    return await work();
  } catch (error) {
    return errorResponse(error);
  }
}

/** Stops reading at the limit, also when the declared length is missing or wrong. */
async function bodyOf(req: Request): Promise<unknown> {
  const tooLarge = () => new ResumeTailorError("request-too-large", `The tailoring request is larger than ${RESUME_TAILOR_MAX_REQUEST_BYTES / 1024} KB.`, 413);
  if (Number(req.headers.get("content-length")) > RESUME_TAILOR_MAX_REQUEST_BYTES) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > RESUME_TAILOR_MAX_REQUEST_BYTES) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ResumeTailorError("invalid-request", "The tailoring request must be JSON.", 400);
  }
}

export function resumeTailorRoutes(options: ResumeTailorRouteOptions = {}) {
  const enabled = options.enabled ?? (() => resumeTailorEnabled());
  return {
    status: (req: Request) =>
      respond(async () => {
        assertTrustedReadBoundary(req);
        return NextResponse.json({ enabled: enabled() }, { headers: { "cache-control": "no-store" } });
      }),
    tailor: withDemoErrorRecording("resume_tailor", (req: Request) =>
      respond(async () => {
        assertSameOriginMutation(req);
        if (!enabled()) throw new ResumeTailorError("tailoring-disabled", "Drafting resume bullets is switched off.", 404);
        // Only the proxy or the service itself names the workspace; a body cannot.
        const workspace = options.workspace ?? resolveWorkspaceContext(req);
        const request = parseTailorRequest(await bodyOf(req));
        return NextResponse.json(await tailorResume(request, { beforeModelCalls: demoQuotaGuard(workspace, "resume_tailor"), signal: req.signal, ...options.tailoring, workspace }));
      })),
  };
}
