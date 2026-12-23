/**
 * Bounded retry for transient model-provider failures (overload, rate limit) during live evaluations only. A
 * temporary 503 says nothing about the pipeline under test, so a run retries the whole case a few times instead of
 * recording noise. Production parsing and JD-fit never use this.
 */

const TRANSIENT = /\b(429|500|502|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|overloaded|high demand|try again later/i;

export function isTransientProviderMessage(message: string | null | undefined) {
  return typeof message === "string" && TRANSIENT.test(message);
}

export function isTransientProviderError(error: unknown) {
  return isTransientProviderMessage(error instanceof Error ? `${error.name} ${error.message}` : String(error));
}

/**
 * What a captured JD-fit failure says to the retry rule. JD-fit reports a failed remote search as `retrieval-failed`
 * (its HTTP 502) without the cause, so it counts as transient here. A search that is really broken fails every attempt.
 */
export function observedFailureMessage(error: { code: string; message: string } | null | undefined) {
  if (!error) return null;
  return error.code === "retrieval-failed" ? `502 ${error.message}` : error.message;
}

export interface RetryPolicy {
  /** Total attempts, including the first. */
  attempts: number;
  /** Wait before retry N (1-based), in milliseconds; the last value repeats. */
  delaysMs: number[];
  sleep: (ms: number) => Promise<void>;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  attempts: 3,
  delaysMs: [10_000, 30_000],
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** Same as the default but with no waiting, for tests and deterministic runs. */
export const NO_WAIT_RETRY_POLICY: RetryPolicy = { ...DEFAULT_RETRY_POLICY, sleep: async () => {} };

/**
 * Runs `attempt` until it succeeds, it fails with a non-transient error, or attempts run out. `failed` lets callers
 * that capture errors instead of throwing (such as a JD-fit observation) say that a result should be retried.
 */
export async function withTransientRetry<T>(
  attempt: (attemptNumber: number) => Promise<T>,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY,
  failed: (value: T) => string | null = () => null,
): Promise<{ value: T; attempts: number }> {
  for (let number = 1; ; number += 1) {
    try {
      const value = await attempt(number);
      const message = failed(value);
      if (number < policy.attempts && isTransientProviderMessage(message)) {
        await policy.sleep(policy.delaysMs[Math.min(number - 1, policy.delaysMs.length - 1)] ?? 0);
        continue;
      }
      return { value, attempts: number };
    } catch (error) {
      if (number >= policy.attempts || !isTransientProviderError(error)) throw error;
      await policy.sleep(policy.delaysMs[Math.min(number - 1, policy.delaysMs.length - 1)] ?? 0);
    }
  }
}
