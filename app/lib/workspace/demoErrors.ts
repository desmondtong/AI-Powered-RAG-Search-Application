import { createDemoRequestClient } from "./context";
import { isPublicDemo, isUuid, WORKSPACE_ID_HEADER } from "./constants";

/** A visitor's steps whose server errors are counted on their visit (record_demo_error). */
export type DemoStep = "upload" | "extract" | "parse" | "index" | "fit_check" | "interview" | "resume_tailor";

export interface DemoErrorRecordingOptions {
  env?: Record<string, string | undefined>;
  /** Records one error for the visitor that sent `request`; defaults to `record_demo_error` with their session. */
  record?: (request: Request, step: DemoStep) => Promise<void>;
  log?: (message: string) => void;
}

async function recordWithVisitorSession(request: Request, step: DemoStep) {
  const { error } = await createDemoRequestClient(request).rpc("record_demo_error", { p_step: step });
  if (error) throw new Error(error.message ?? "unknown error");
}

/**
 * Wraps a demo visitor's route handler (demo analytics, design D7): when it answers with a server error on the demo
 * service, the error is counted on the visitor's visit. Recording is best effort, only logged when it fails, and never
 * changes the response. The owner service never records.
 */
export function withDemoErrorRecording<A extends unknown[]>(
  step: DemoStep,
  handler: (request: Request, ...args: A) => Promise<Response>,
  options: DemoErrorRecordingOptions = {},
): (request: Request, ...args: A) => Promise<Response> {
  return async (request, ...args) => {
    const response = await handler(request, ...args);
    if (response.status >= 500 && isPublicDemo(options.env) && isUuid(request.headers.get(WORKSPACE_ID_HEADER))) {
      try {
        await (options.record ?? recordWithVisitorSession)(request, step);
      } catch (error) {
        (options.log ?? ((message: string) => console.error(message)))(
          `Recording a demo ${step} error failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    return response;
  };
}
