import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NO_WAIT_RETRY_POLICY, isTransientProviderError, isTransientProviderMessage, observedFailureMessage, withTransientRetry } from "./transient";

const OVERLOADED = new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}');

describe("rag-eval transient provider retry", () => {
  it("recognises overload and rate-limit errors, not validation errors", () => {
    assert.equal(isTransientProviderError(OVERLOADED), true);
    assert.equal(isTransientProviderError(new Error("429 RESOURCE_EXHAUSTED")), true);
    assert.equal(isTransientProviderError(new Error("Quote was not found in source block: block-0003")), false);
  });

  it("retries a thrown transient error and reports the attempts used", async () => {
    let calls = 0;
    const result = await withTransientRetry(async () => {
      calls += 1;
      if (calls < 3) throw OVERLOADED;
      return "ok";
    }, NO_WAIT_RETRY_POLICY);
    assert.deepEqual(result, { value: "ok", attempts: 3 });
  });

  it("gives up after the last attempt and never retries a non-transient error", async () => {
    await assert.rejects(withTransientRetry(async () => Promise.reject(OVERLOADED), NO_WAIT_RETRY_POLICY), /high demand/);
    let calls = 0;
    await assert.rejects(
      withTransientRetry(async () => {
        calls += 1;
        throw new Error("invalid JSON");
      }, NO_WAIT_RETRY_POLICY),
      /invalid JSON/,
    );
    assert.equal(calls, 1);
  });

  it("treats a failed remote search as transient, but not a rejected request or invalid output", () => {
    assert.equal(isTransientProviderMessage(observedFailureMessage({ code: "retrieval-failed", message: "Approved experience evidence could not be searched." })), true);
    assert.equal(isTransientProviderMessage(observedFailureMessage({ code: "model-invalid-output", message: "The report was not valid." })), false);
    assert.equal(observedFailureMessage(null), null);
  });

  it("retries a captured failure that names a transient error", async () => {
    let calls = 0;
    const result = await withTransientRetry(
      async () => ({ error: calls++ === 0 ? { message: OVERLOADED.message } : null }),
      NO_WAIT_RETRY_POLICY,
      (value) => value.error?.message ?? null,
    );
    assert.equal(result.attempts, 2);
    assert.equal(result.value.error, null);
  });
});
