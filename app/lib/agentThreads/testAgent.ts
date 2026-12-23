import { Annotation, END, START, StateGraph, interrupt } from "@langchain/langgraph";
import { z } from "zod";
import { agentThreads, type AgentKind, type ThreadGraph } from "./index";
import { FakeThreadStore } from "./testing";

/** A small agent for tests: asks three questions, stops once between steps with nothing to ask, then ends. */
const state = z.object({
  goal: z.string(),
  asked: z.number().int().min(0).max(3),
  answers: z.array(z.string()),
  reviewed: z.boolean(),
  note: z.unknown(),
});
const channels = Annotation.Root({
  goal: Annotation<string>,
  asked: Annotation<number>,
  answers: Annotation<string[]>,
  reviewed: Annotation<boolean>,
  note: Annotation<unknown>,
});

export interface TestAgentHooks {
  model?: (asked: number) => void | Promise<void>;
}

export function testAgent(hooks: TestAgentHooks = {}, overrides: Partial<AgentKind<typeof state.shape>> = {}): AgentKind<typeof state.shape> {
  return {
    kind: "gap-interview",
    formatVersion: 1,
    state,
    leaseSeconds: 60,
    turnTimeoutMs: 20_000,
    ttlSeconds: 3_600,
    build: ({ checkpointer, modelAllowed }) =>
      new StateGraph(channels)
        .addNode("think", async (now) => {
          if (!modelAllowed) return { asked: 3 };
          await hooks.model?.(now.asked ?? 0);
          return { asked: (now.asked ?? 0) + 1 };
        })
        .addNode("ask", (now) => {
          const text = interrupt<unknown, string>({ id: `q${now.asked}`, type: "question", text: `Question ${now.asked}?` });
          return { answers: [...(now.answers ?? []), text] };
        })
        .addNode("pause", () => {
          interrupt({ id: "step-review", type: "continue" });
          return {};
        })
        .addNode("review", async () => {
          await hooks.model?.(99);
          return { reviewed: true };
        })
        .addEdge(START, "think")
        .addEdge("think", "ask")
        .addConditionalEdges("ask", (now) => (now.asked < 3 ? "think" : "pause"), ["think", "pause"])
        .addEdge("pause", "review")
        .addEdge("review", END)
        .compile({ checkpointer }) as unknown as ThreadGraph,
    ...overrides,
  };
}

export const WORKSPACE = "a0000000-0000-4000-8000-00000000000a";

/** Run as its own process by the tests: `node testAgent.js <store file> <start|reply|recover> [json] [kill at call]`. */
async function main([file, action, json = "null", kill]: string[]) {
  const store = new FakeThreadStore(file);
  let calls = 0;
  let modelCalls = 0;
  store.before = () => {
    if (kill && ++calls === Number(kill)) process.kill(process.pid, "SIGKILL");
  };
  const threads = agentThreads({ workspaceId: WORKSPACE, client: store }, testAgent({ model: () => void (modelCalls += 1) }));
  const input = JSON.parse(json);
  const view =
    action === "start" ? await threads.start({ callerRef: "p", title: "", input: { goal: "g" }, usesModel: true })
    : action === "reply" ? await threads.reply(input.id, { ...input, usesModel: true })
    : await threads.recover(input.id);
  console.log(JSON.stringify({ id: view.thread.id, pending: view.thread.pending, state: view.state, modelCalls }));
}

if (require.main === module) void main(process.argv.slice(2));
