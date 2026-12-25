/** Model-call helpers shared by the evidence investigator, the gap interviewer and the resume tailor. */
import type { JdFitModelClient } from "../jdFit/generation";

const TRACING_VARIABLES = ["LANGSMITH_TRACING_V2", "LANGCHAIN_TRACING_V2", "LANGSMITH_TRACING", "LANGCHAIN_TRACING"] as const;

/**
 * LangChain sends every prompt to LangSmith when one of these is set. Agent prompts carry the user's
 * experience, so the variables are removed from this process before any graph or model runs. They are deleted, not
 * set to "false": LangChain treats any LANGCHAIN_TRACING value as on.
 */
export function disableTracing() {
  for (const name of TRACING_VARIABLES) delete process.env[name];
}

/** Limits each attempt and repeats one that failed or stalled, once per turn. */
export function steadyClient(client: JdFitModelClient, callMs: number): JdFitModelClient {
  let repeats = 1;
  const attempt = async (request: Parameters<JdFitModelClient["models"]["generateContent"]>[0]) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stalled = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("The model did not reply in time.")), callMs);
    });
    try {
      return await Promise.race([client.models.generateContent({ ...request, config: { ...request.config, httpOptions: { timeout: callMs } } }), stalled]);
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    models: {
      generateContent: async (request) => {
        try {
          return await attempt(request);
        } catch (error) {
          if (repeats-- <= 0) throw error;
          return attempt(request);
        }
      },
    },
  };
}
