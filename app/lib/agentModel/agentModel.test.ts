import assert from "node:assert/strict";
import { test } from "node:test";
import { JdFitDeadline, generateWithOneRepair, type JdFitModelClient, type JdFitTokenUsage } from "../jdFit/generation";
import { steadyClient } from "./index";

type Request = Parameters<JdFitModelClient["models"]["generateContent"]>[0];

function recorder() {
  const requests: Request[] = [];
  const client: JdFitModelClient = {
    models: {
      generateContent: async (request) => {
        requests.push(request);
        return { text: "{}", candidates: [{ finishReason: "STOP" }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 3, thoughtsTokenCount: 4 }, modelVersion: "m-001" };
      },
    },
  };
  return { requests, client };
}

const call = (client: JdFitModelClient, extra: Partial<Parameters<typeof generateWithOneRepair>[0]> = {}) =>
  generateWithOneRepair({
    client,
    model: "m",
    systemInstruction: "system",
    responseSchema: { type: "object" },
    maxOutputTokens: 100,
    deadline: new JdFitDeadline(5_000, () => 0),
    stage: "test",
    buildContents: () => "contents",
    validate: () => ({ ok: true as const, value: null }),
    ...extra,
  });

test("a caller that sets no new option sends the request it always sent", async () => {
  const { requests, client } = recorder();
  await call(client);
  assert.deepEqual(requests, [
    {
      model: "m",
      contents: "contents",
      config: {
        temperature: 0.1,
        maxOutputTokens: 100,
        automaticContinuation: false,
        responseMimeType: "application/json",
        responseSchema: { type: "object" },
        httpOptions: { timeout: 5_000 },
        systemInstruction: "system",
      },
    },
  ]);
  assert.deepEqual(Object.keys(requests[0].config), ["temperature", "maxOutputTokens", "automaticContinuation", "responseMimeType", "responseSchema", "httpOptions", "systemInstruction"]);
});

test("thinking level, abort signal and usage reach the request and the caller", async () => {
  const { requests, client } = recorder();
  const usage: JdFitTokenUsage[] = [];
  const { signal } = new AbortController();
  await call(client, { thinkingLevel: "medium", signal, onUsage: (entry) => usage.push(entry) });
  assert.deepEqual(requests[0].config.thinkingConfig, { thinkingLevel: "MEDIUM" });
  assert.equal(requests[0].config.abortSignal, signal);
  assert.deepEqual(usage, [{ input: 10, output: 7, modelVersion: "m-001" }]);
});

test("a stalled call is asked once more and no further", async () => {
  let calls = 0;
  const stalled = steadyClient({ models: { generateContent: () => (calls++, new Promise(() => {})) } }, 5);
  await assert.rejects(stalled.models.generateContent({ model: "m", contents: "", config: {} }), /in time/);
  assert.equal(calls, 2);
});
