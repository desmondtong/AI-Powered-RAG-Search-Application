import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { WRITES_IDX_MAP } from "@langchain/langgraph-checkpoint";
import { AgentThreadError, agentThreads, type AgentThreadErrorCode } from "./index";
import { toPlainJson } from "./plainJson";
import { RESERVED_WRITE_INDEX, WorkspaceCheckpointSaver } from "./saver";
import { FakeThreadStore } from "./testing";
import { WORKSPACE, testAgent, type TestAgentHooks } from "./testAgent";

const OTHER_WORKSPACE = "b0000000-0000-4000-8000-00000000000b";
const START = { callerRef: "ref", title: "Title", input: { goal: "g" }, usesModel: true };
const answer = (reply_to: string, input = `answer to ${reply_to}`) => ({ reply_to, input, usesModel: true });
const open = (store: FakeThreadStore, hooks?: TestAgentHooks, overrides?: Parameters<typeof testAgent>[1], workspaceId = WORKSPACE) =>
  agentThreads({ workspaceId, client: store }, testAgent(hooks, overrides));
const refusal = (code: AgentThreadErrorCode) => (error: unknown) => error instanceof AgentThreadError && error.code === code;

/** Replies to everything until the agent ends. */
async function finish(threads: ReturnType<typeof open>, id: string) {
  let view = await threads.recover(id);
  while (view.thread.status === "waiting") view = await threads.reply(id, answer(view.thread.pending!.id));
  return view;
}

const FINAL = { goal: "g", asked: 3, answers: ["answer to q1", "answer to q2", "answer to q3"], reviewed: true };

describe("saved state as plain data", () => {
  it("reserves the same places as LangGraph for its own writes", () => {
    assert.deepEqual(RESERVED_WRITE_INDEX, WRITES_IDX_MAP);
  });

  it("refuses what JSON would flatten and removes what the database refuses", () => {
    assert.deepEqual(toPlainJson({ a: "x\u0000y\ud800", b: undefined, c: [undefined, 1] }), { a: "xy\ufffd", c: [null, 1] });
    for (const value of [new Date(), new Map(), () => 1, Number.NaN, BigInt(1)]) assert.throws(() => toPlainJson({ value }), /plain JSON; state\.value/);
  });

  it("returns a serialized-object payload as data, through a whole conversation", async () => {
    const payload = { lc: 1, type: "constructor", id: ["langchain_core", "messages", "HumanMessage"], kwargs: { content: "hi" } };
    const store = new FakeThreadStore();
    const threads = open(store);
    const { thread } = await threads.start({ ...START, input: { goal: "g", note: payload } as never });
    assert.deepEqual((await finish(threads, thread.id)).state, { ...FINAL, note: payload });
  });

  it("keeps writes in task path, task id and index order, first ordinary write and last reserved one winning", async () => {
    const store = new FakeThreadStore();
    const scope = { workspaceId: WORKSPACE, client: store };
    const { data } = await store.rpc("create_agent_thread", { p_workspace_id: WORKSPACE, p_kind: "gap-interview", p_caller_ref: "w", p_title: "", p_format_version: 1, p_input: {}, p_uses_model: false, p_ttl_seconds: 60 });
    const id = (data as { thread: { id: string } }).thread.id;
    const begun = await store.rpc("begin_agent_turn", { p_workspace_id: WORKSPACE, p_thread_id: id, p_reply_to: null, p_input: null, p_uses_model: false, p_lease_seconds: 60 });
    const saver = new WorkspaceCheckpointSaver({ scope, leaseToken: (begun.data as { lease_token: string }).lease_token });
    const at = await saver.put({ configurable: { thread_id: id } }, { v: 4, id: "c1", ts: "", channel_values: {}, channel_versions: {}, versions_seen: {} }, { source: "loop", step: 0, parents: {} });
    await saver.putWrites(at, [["x", "b0"], ["y", "b1"]], "t1", "~, b");
    await saver.putWrites(at, [["__interrupt__", "old"]], "t0", "~, 😀");
    await saver.putWrites(at, [["__interrupt__", "new"]], "t0", "~, 😀");
    await saver.putWrites(at, [["x", "late"]], "t1", "~, b");
    await saver.putWrites(at, [["x", "first"]], "t9");
    assert.deepEqual((await saver.getTuple(at))?.pendingWrites?.map(([, , value]) => value), ["first", "b0", "b1", "new"]);
    assert.equal((await Array.fromAsync(saver.list(at))).length, 1);
    await assert.rejects(new WorkspaceCheckpointSaver({ scope }).put(at, {} as never, {} as never), refusal("lease-lost"));
    await assert.rejects(saver.getTuple({ configurable: { thread_id: id, checkpoint_ns: "child" } }), /subgraph/);
  });
});

describe("conversations", () => {
  it("runs from question to question, stops once with nothing to ask, and ends", async () => {
    const store = new FakeThreadStore();
    const threads = open(store);
    let view = await threads.start(START);
    const id = view.thread.id;
    const seen: string[] = [];
    while (view.thread.status === "waiting") {
      seen.push(`${view.thread.pending!.type} ${view.thread.pending!.id}`);
      view = await threads.reply(id, answer(view.thread.pending!.id));
    }
    assert.deepEqual(seen, ["question q1", "question q2", "question q3", "continue step-review"]);
    assert.equal(view.thread.status, "finished");
    assert.deepEqual(view.state, FINAL);
  });

  it("shows a waiting conversation again without a model call, from a new instance", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    const hooks = { model: () => assert.fail("a model was called") };
    assert.equal((await open(store, hooks).read(thread.id)).thread.pending?.id, "q1");
    assert.equal((await open(store, hooks).start(START)).thread.id, thread.id);
    assert.equal((await open(store, hooks).recover(thread.id)).thread.pending?.id, "q1");
  });

  for (const slow of ["save_agent_checkpoint", "save_agent_writes"]) {
    it(`saves a step's checkpoint, its results and the next checkpoint in that order when ${slow} is slow`, async () => {
      const store = new FakeThreadStore();
      store.before = (name) => new Promise((resolve) => setTimeout(resolve, name === slow ? 15 : 0));
      const threads = open(store);
      const { thread } = await threads.start(START);
      assert.deepEqual((await finish(threads, thread.id)).state, FINAL);
    });
  }

  it("ends the turn when a checkpoint cannot be saved, and continues at the next request", { timeout: 10_000 }, async () => {
    const store = new FakeThreadStore();
    const threads = open(store);
    let failed = false;
    store.before = (name) => {
      if (name !== "save_agent_checkpoint" || failed) return;
      failed = true;
      throw new Error("connection lost");
    };
    await assert.rejects(threads.start(START), /connection lost/);
    assert.equal((await threads.start(START)).thread.pending?.id, "q1");
  });

  it("continues in a new process, also after a process was killed before or after the answer was recorded", async () => {
    const directory = mkdtempSync(join(tmpdir(), "agent-threads-"));
    const child = (...args: string[]) => {
      const run = spawnSync(process.execPath, [join(__dirname, "testAgent.js"), ...args], { encoding: "utf8" });
      assert.ok(run.signal === "SIGKILL" || run.stdout, run.stderr);
      return { killed: run.signal === "SIGKILL", output: run.stdout ? JSON.parse(run.stdout) : null };
    };
    try {
      const file = join(directory, "plain");
      const { output } = child(file, "start");
      const next = child(file, "reply", JSON.stringify({ id: output.id, reply_to: "q1", input: "mine" })).output;
      assert.deepEqual([next.state.answers, next.pending.id, next.modelCalls], [["mine"], "q2", 1]);

      const recorded: boolean[] = [];
      for (const call of [3, 4, 5, 6, 7, 8]) {
        const killedFile = join(directory, `killed-${call}`);
        const { id } = child(killedFile, "start").output;
        assert.equal(child(killedFile, "reply", JSON.stringify({ id, reply_to: "q1", input: "mine" }), String(call)).killed, true);
        const store = new FakeThreadStore(killedFile);
        // The killed process still holds its lease.
        store.now = () => Date.now() + 61_000;
        const before = await open(store).read(id);
        assert.deepEqual([before.thread.status, before.thread.pending_input], ["running", "mine"]);
        recorded.push(before.state?.answers?.[0] === "mine");
        const view = await open(store).recover(id);
        assert.deepEqual([view.state?.answers, view.thread.pending?.id], [["mine"], "q2"]);
      }
      assert.ok(recorded.includes(false) && recorded.includes(true), "both sides of recording the answer were covered");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  for (const moment of ["before", "after"] as const) {
    it(`loses and doubles nothing when the instance dies ${moment} any single database call`, async () => {
      let total = Number.POSITIVE_INFINITY;
      for (let fatal = 1; fatal <= total; fatal += 1) {
        const store = new FakeThreadStore();
        let clock = Date.now();
        store.now = () => clock;
        let calls = 0;
        let dead = false;
        const strike = () => {
          if (dead || ++calls === fatal) {
            dead = true;
            throw new Error("instance lost");
          }
        };
        store[moment] = strike;
        if (moment === "after") store.before = () => { if (dead) throw new Error("instance lost"); };
        // The client repeats what it sent until it gets an answer, as the page does.
        const insist = async <T>(send: () => Promise<T>) => {
          try {
            return await send();
          } catch (error) {
            assert.ok(dead, `call ${fatal}: ${(error as Error).message}`);
            store.before = () => undefined;
            store.after = () => undefined;
            dead = false;
            calls = Number.NEGATIVE_INFINITY;
            clock += 61_000;
            return send();
          }
        };
        let view = await insist(() => open(store).start(START));
        while (view.thread.status === "waiting") {
          const reply = answer(view.thread.pending!.id);
          view = await insist(() => open(store).reply(view.thread.id, reply));
        }
        assert.deepEqual([view.thread.status, view.state], ["finished", FINAL], `call ${fatal}`);
        if (calls > 0) total = Math.min(total, calls);
      }
      assert.ok(total > 40 && total < 200, `${total} calls were tried`);
    });
  }

  it("keeps an accepted reply when a step fails, and continues at once", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    await assert.rejects(open(store, { model: () => { throw new Error("model down"); } }).reply(thread.id, answer("q1")), /model down/);
    const failed = await open(store).read(thread.id);
    assert.deepEqual([failed.thread.status, failed.state?.answers], ["running", ["answer to q1"]]);
    assert.deepEqual((await finish(open(store), thread.id)).state, FINAL);
  });

  it("applies one of two simultaneous replies, and answers a repeat with the current state", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const first = open(store, { model: () => gate }).reply(thread.id, answer("q1", "one"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    await assert.rejects(open(store).reply(thread.id, answer("q1", "two")), refusal("question-changed"));
    assert.equal((await open(store).reply(thread.id, answer("q1", "one"))).thread.status, "running");
    release();
    assert.deepEqual((await first).state?.answers, ["one"]);
    const turn = (await first).thread.turn;
    const repeat = await open(store, { model: () => assert.fail("a model was called") }).reply(thread.id, answer("q1", "one"));
    assert.deepEqual([repeat.state?.answers, repeat.thread.turn], [["one"], turn]);
    await assert.rejects(open(store).reply(thread.id, answer("q1", "other")), refusal("question-changed"));
    assert.deepEqual((await open(store).read(thread.id)).state?.answers, ["one"]);
  });

  it("works through a lost reply before refusing a different one", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    await assert.rejects(open(store, { model: () => { throw new Error("down"); } }).reply(thread.id, answer("q1", "one")));
    await assert.rejects(open(store).reply(thread.id, answer("q1", "two")), refusal("question-changed"));
    const view = await open(store).read(thread.id);
    assert.deepEqual([view.state?.answers, view.thread.pending?.id], [["one"], "q2"]);
  });

  it("runs a step without a question once per request", async () => {
    const store = new FakeThreadStore();
    let reviews = 0;
    const threads = open(store, { model: (asked) => void (reviews += asked === 99 ? 1 : 0) });
    const { thread } = await threads.start(START);
    for (const id of ["q1", "q2", "q3"]) await threads.reply(thread.id, answer(id));
    assert.equal(reviews, 0);
    await threads.reply(thread.id, answer("step-review", "go"));
    assert.equal((await threads.reply(thread.id, answer("step-review", "go"))).thread.status, "finished");
    assert.equal(reviews, 1);
  });

  it("answers another workspace's conversation like an unknown one", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    const visitor = open(store, {}, {}, OTHER_WORKSPACE);
    const messages = new Set<string>();
    for (const id of [thread.id, "c0000000-0000-4000-8000-00000000000c"]) {
      for (const attempt of [() => visitor.read(id), () => visitor.reply(id, answer("q1")), () => visitor.recover(id), () => visitor.remove(id)]) {
        await assert.rejects(attempt, (error: AgentThreadError) => messages.add(`${error.code} ${error.message}`) && error.code === "not-found");
      }
    }
    assert.equal(messages.size, 1);
    assert.deepEqual(await visitor.list(), []);
    assert.ok(store.calls.every(({ args }) => typeof args.p_workspace_id === "string"), "every call names its workspace");
    assert.equal((await open(store).list()).length, 1);
  });

  it("expires after inactivity, and starts afresh for the same caller", async () => {
    const store = new FakeThreadStore();
    let clock = Date.now();
    store.now = () => clock;
    const threads = open(store);
    const { thread } = await threads.start(START);
    clock += 3_000_000;
    await threads.reply(thread.id, answer("q1"));
    clock += 3_000_000;
    assert.equal((await threads.read(thread.id)).thread.status, "waiting");
    clock += 700_000;
    await assert.rejects(threads.read(thread.id), refusal("not-found"));
    assert.notEqual((await threads.start(START)).thread.id, thread.id);
  });

  it("deletes everything it saved", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    await open(store).remove(thread.id);
    assert.deepEqual(store.data, { threads: {}, checkpoints: {}, writes: {} });
    await assert.rejects(open(store).remove(thread.id), refusal("not-found"));
  });

  it("does not keep more state for a longer conversation", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    const rows = () => [Object.keys(store.data.checkpoints).length, store.data.writes[thread.id].length];
    const first = rows();
    await open(store).reply(thread.id, answer("q1"));
    await open(store).reply(thread.id, answer("q2"));
    assert.deepEqual(rows(), first);
    assert.equal(first[0], 1);
  });

  it("does not continue altered state, calls no model for it, and keeps it readable", async () => {
    const channel = (name: string, value: unknown) => (store: FakeThreadStore, id: string) => {
      (store.data.checkpoints[id].checkpoint.channel_values as Record<string, unknown>)[name] = value;
    };
    const write = (name: string, value: unknown) => (store: FakeThreadStore, id: string) => {
      store.data.writes[id].push({ checkpoint_id: store.data.checkpoints[id].checkpoint_id, task_id: "t", idx: 0, task_path: "", channel: name, value });
    };
    const alterations = [
      channel("asked", -5), channel("answers", "none"), channel("extra", 1), channel("__pregel_tasks", [{ node: "review", args: {} }]),
      write("asked", "x"), write("__pregel_tasks", { node: "review", args: {} }), write("unknown", 1),
      (store: FakeThreadStore, id: string) => { store.data.checkpoints[id].checkpoint.channel_versions = null; },
    ];
    for (const [index, alter] of alterations.entries()) {
      const store = new FakeThreadStore();
      const { thread } = await open(store).start(START);
      alter(store, thread.id);
      const threads = open(store, { model: () => assert.fail("a model was called") });
      const view = await threads.read(thread.id);
      assert.deepEqual([view.continuable, view.state, view.raw?.goal], [false, null, "g"], `alteration ${index}`);
      await assert.rejects(threads.reply(thread.id, answer("q1")), refusal("cannot-continue"), `alteration ${index}`);
      await threads.remove(thread.id);
    }
  });

  it("does not continue a conversation of another format version, and changes nothing in it", async () => {
    const store = new FakeThreadStore();
    const { thread } = await open(store).start(START);
    await open(store).reply(thread.id, answer("q1"));
    const saved = structuredClone(store.data);
    const newer = open(store, { model: () => assert.fail("a model was called") }, { formatVersion: 2 });
    await assert.rejects(newer.reply(thread.id, answer("q2")), refusal("cannot-continue"));
    assert.deepEqual(store.data, saved);
    const view = await newer.read(thread.id);
    assert.deepEqual([view.continuable, view.raw?.answers], [false, ["answer to q1"]]);
    await newer.remove(thread.id);
  });

  it("ends without a model once the demo's model turns are used", async () => {
    const store = new FakeThreadStore();
    store.modelTurns = 1;
    let models = 0;
    const threads = open(store, { model: () => void (models += 1) });
    const { thread } = await threads.start(START);
    const view = await threads.reply(thread.id, answer("q1"));
    assert.deepEqual([models, view.state?.answers, view.thread.status], [1, ["answer to q1"], "waiting"]);
  });

  it("reports the limit on unfinished conversations", async () => {
    const store = new FakeThreadStore();
    const threads = open(store);
    for (let index = 0; index < 10; index += 1) await threads.start({ ...START, callerRef: `ref-${index}` });
    await assert.rejects(threads.start(START), refusal("limit"));
    assert.equal((await threads.start({ ...START, callerRef: "ref-3" })).thread.status, "waiting");
  });

  it("stops a turn that takes longer than its limit, before the lease ends", async () => {
    const store = new FakeThreadStore();
    const slow = open(store, { model: () => new Promise((resolve) => setTimeout(resolve, 500)) }, { turnTimeoutMs: 100 });
    await assert.rejects(slow.start(START), /abort|timeout/i);
    assert.equal((await open(store).start(START)).thread.pending?.id, "q1");
  });
});
