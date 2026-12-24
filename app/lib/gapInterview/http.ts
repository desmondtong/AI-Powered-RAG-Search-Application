/** The interview routes. Dependencies are injectable for tests; the route files pass none. */
import { NextResponse } from "next/server";
import { ExperienceApiError, assertSameOriginMutation, assertTrustedReadBoundary } from "../experience/apiRoutes";
import { WorkspaceRequestError, isUuid, resolveWorkspaceContext, withDemoErrorRecording, type WorkspaceContext } from "../workspace";
import { InterviewError, answerInterview, deleteInterview, listInterviews, readInterview, saveInterviewNotes, startInterview, type InterviewDependencies } from "./index";

export interface InterviewRouteOptions {
  workspace?: WorkspaceContext;
  dependencies?: InterviewDependencies;
}

type RouteContext = { params: Promise<{ id?: string }> };

const RETRYABLE = new Set(["interview-failed"]);

/** Unknown errors are reported generically: their messages can hold questions, answers or internal details. */
export function interviewErrorResponse(error: unknown) {
  if (error instanceof InterviewError || error instanceof WorkspaceRequestError || error instanceof ExperienceApiError) {
    if (error.status >= 500) console.error("Interview request failed:", error.code);
    const details = Object.keys(error.details).length > 0 ? { details: error.details } : {};
    return NextResponse.json({ error: { code: error.code, message: error.message, retryable: RETRYABLE.has(error.code), ...details } }, { status: error.status });
  }
  console.error("Interview request failed: unexpected error");
  return NextResponse.json({ error: { code: "interview-failed", message: "The interview request failed. Try again.", retryable: true } }, { status: 500 });
}

async function respond(work: () => Promise<Response>) {
  try {
    return await work();
  } catch (error) {
    return interviewErrorResponse(error);
  }
}

async function bodyOf(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new InterviewError("invalid-request", "The interview request must be JSON.", 400);
  }
}

async function idOf(context: RouteContext) {
  const { id } = await context.params;
  if (!isUuid(id)) throw new InterviewError("interview-not-found", "This interview does not exist or has expired.", 404);
  return id;
}

export function interviewRoutes(options: InterviewRouteOptions = {}) {
  const { dependencies } = options;
  // Only the proxy or the service itself names the workspace; a body cannot.
  const workspaceOf = (req: Request) => options.workspace ?? resolveWorkspaceContext(req);
  return {
    list: (req: Request) =>
      respond(async () => {
        assertTrustedReadBoundary(req);
        return NextResponse.json({ interviews: await listInterviews(workspaceOf(req), dependencies) });
      }),
    start: withDemoErrorRecording("interview", (req: Request) =>
      respond(async () => {
        assertSameOriginMutation(req);
        const workspace = workspaceOf(req);
        return NextResponse.json({ interview: await startInterview(await bodyOf(req), workspace, dependencies) }, { status: 201 });
      })),
    read: (req: Request, context: RouteContext) =>
      respond(async () => {
        assertTrustedReadBoundary(req);
        const workspace = workspaceOf(req);
        return NextResponse.json({ interview: await readInterview(await idOf(context), workspace, dependencies) });
      }),
    remove: (req: Request, context: RouteContext) =>
      respond(async () => {
        assertSameOriginMutation(req);
        const workspace = workspaceOf(req);
        await deleteInterview(await idOf(context), workspace, dependencies);
        return new NextResponse(null, { status: 204 });
      }),
    answer: withDemoErrorRecording("interview", (req: Request, context: RouteContext) =>
      respond(async () => {
        assertSameOriginMutation(req);
        const workspace = workspaceOf(req);
        const id = await idOf(context);
        return NextResponse.json({ interview: await answerInterview(id, await bodyOf(req), workspace, dependencies) });
      })),
    saveNotes: withDemoErrorRecording("interview", (req: Request, context: RouteContext) =>
      respond(async () => {
        assertSameOriginMutation(req);
        const workspace = workspaceOf(req);
        const id = await idOf(context);
        return NextResponse.json({ interview: await saveInterviewNotes(id, await bodyOf(req), workspace, dependencies) });
      })),
  };
}
