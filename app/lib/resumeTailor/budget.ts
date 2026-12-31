import type { JdFitDeadline, JdFitModelClient } from "../jdFit/generation";
import { RESUME_TAILOR_CALL_MS, RESUME_TAILOR_MAX_CALLS } from "./config";

/** Counts every model call of a run, repeats and repairs included, and refuses one more than allowed. */
export class RunBudget {
  calls = 0;
  readonly tokens = { input: 0, output: 0 };
  readonly client: JdFitModelClient;

  constructor(
    client: JdFitModelClient,
    readonly deadline: JdFitDeadline,
    readonly signal: AbortSignal,
    private readonly maxCalls = RESUME_TAILOR_MAX_CALLS,
    /** Time limit of one call. */
    readonly callMs = RESUME_TAILOR_CALL_MS,
  ) {
    this.client = {
      models: {
        generateContent: async (request) => {
          signal.throwIfAborted();
          if (this.spent()) throw new Error("The run has no calls or time left.");
          this.calls += 1;
          const response = await client.models.generateContent(request);
          // Counted here, so that a reply that is repeated or repaired later counts too.
          this.tokens.input += response.usageMetadata?.promptTokenCount ?? 0;
          this.tokens.output += (response.usageMetadata?.candidatesTokenCount ?? 0) + (response.usageMetadata?.thoughtsTokenCount ?? 0);
          return response;
        },
      },
    };
  }

  spent() {
    return this.calls >= this.maxCalls || this.deadline.remainingMs() <= 0;
  }
}
