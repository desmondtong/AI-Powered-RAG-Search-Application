import { Command, type StateSnapshot } from "@langchain/langgraph";
import { z } from "zod";
import { AgentThreadError, unwrap, type AgentThreadScope } from "./client";
import { toPlainJson } from "./plainJson";
import { WorkspaceCheckpointSaver, type SavedState } from "./saver";

/** What a waiting conversation waits for: the value its graph passed to `interrupt()`. */
export interface Pending {
  /** Different for every pause of a conversation. A reply names it. */
  id: string;
  /** `continue` asks the user nothing: the agent only stopped between two steps. */
  type: string;
  [key: string]: unknown;
}

const threadSchema = z.object({
  id: z.string(),
  kind: z.string(),
  caller_ref: z.string(),
  title: z.string(),
  format_version: z.number(),
  status: z.enum(["running", "waiting", "finished", "failed"]),
  turn: z.number(),
  model_turns: z.number(),
  pending: z.looseObject({ id: z.string(), type: z.string() }).nullable(),
  pending_input: z.unknown(),
  lease_expires_at: z.string().nullable(),
  result: z.unknown(),
  expires_at: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type AgentThread = z.infer<typeof threadSchema>;

/** The part of a compiled LangGraph graph that the service uses. */
export interface ThreadGraph {
  invoke(input: unknown, config: Record<string, unknown>): Promise<unknown>;
  getState(config: Record<string, unknown>): Promise<StateSnapshot>;
}

export interface TurnContext {
  checkpointer: WorkspaceCheckpointSaver;
  /** False when the turn asked for a model but the demo's turns are used up: the graph must end without one. */
  modelAllowed: boolean;
}

/**
 * An agent whose conversations are saved. Rules for its graph:
 * - every channel is last-value (no reducers), and `state` describes them all;
 * - a pause is `interrupt({ id, type, ... })` alone in its node, with an id used once per conversation;
 * - a node may run again after a lost instance, so its side effects must be safe to repeat.
 */
export interface AgentKind<Shape extends z.ZodRawShape = z.ZodRawShape> {
  kind: string;
  /** Raise it when a saved conversation can no longer be continued by the new graph. */
  formatVersion: number;
  state: z.ZodObject<Shape>;
  /** Longer than `turnTimeoutMs`, which stops the graph before another request may take over. */
  leaseSeconds: number;
  turnTimeoutMs: number;
  ttlSeconds: number;
  build(context: TurnContext): ThreadGraph;
}

export interface AgentThreadView<State> {
  thread: AgentThread;
  /**
   * The saved state: `null` before the first step is saved. For a thread that cannot be continued it is the raw,
   * unchecked data, so that what the user wrote can still be shown.
   */
  state: State | null;
  raw: Record<string, unknown> | null;
  /** False for another format version or state that fails its check. */
  continuable: boolean;
}

export interface Reply {
  /** `pending.id` of the question it answers. */
  reply_to: string;
  input: unknown;
  usesModel: boolean;
}

interface Begun {
  outcome: "started" | "recovered" | "busy" | "idle" | "applied" | "stale" | "not-found";
  same_input?: boolean;
  lease_token?: string;
  model_allowed?: boolean;
  thread?: unknown;
}

const RESERVED_WRITES = new Set(["__error__", "__interrupt__", "__resume__", "__no_writes__"]);

/** Refuses saved state that the agent's graph could not have written. */
export function assertSavedState(state: z.ZodObject, saved: SavedState) {
  const partial = state.partial().strict();
  const isRoute = (channel: string) => channel.startsWith("branch:to:");
  const envelope = z.object({
    id: z.literal(saved.checkpoint_id),
    channel_values: z.record(z.string(), z.unknown()),
    channel_versions: z.record(z.string(), z.union([z.string(), z.number()])),
    versions_seen: z.record(z.string(), z.record(z.string(), z.union([z.string(), z.number()]))),
  });
  const parsed = envelope.safeParse(saved.checkpoint);
  let valid = parsed.success;
  if (parsed.success) {
    const { __start__: input, __pregel_tasks: sends = [], ...channels } = parsed.data.channel_values;
    const values = Object.fromEntries(Object.entries(channels).filter(([channel]) => !isRoute(channel)));
    // LangGraph always saves this list. An entry would run a node with arguments of its own; no kind uses that.
    valid = Array.isArray(sends) && sends.length === 0 && partial.safeParse(values).success && (input === undefined || partial.safeParse(input).success);
  }
  valid &&= saved.writes.every(({ channel, value }) =>
    RESERVED_WRITES.has(channel) || isRoute(channel) || partial.safeParse({ [channel]: value }).success);
  if (!valid) throw new AgentThreadError("cannot-continue", "The saved conversation cannot be read by this agent.");
}

export function agentThreads<Shape extends z.ZodRawShape>(scope: AgentThreadScope, kind: AgentKind<Shape>) {
  type State = Partial<z.infer<z.ZodObject<Shape>>>;
  const call = <T>(name: string, args: Record<string, unknown>) =>
    unwrap<T>(scope.client.rpc(name, { p_workspace_id: scope.workspaceId, ...args }));
  const check = (saved: SavedState) => assertSavedState(kind.state, saved);
  const notFound = () => new AgentThreadError("not-found", "This conversation does not exist or has expired.");

  async function readThread(id: string): Promise<AgentThread> {
    const data = await call<unknown>("read_agent_thread", { p_thread_id: id });
    const thread = data === null ? null : threadSchema.parse(data);
    if (!thread || thread.kind !== kind.kind) throw notFound();
    return thread;
  }

  async function read(id: string): Promise<AgentThreadView<State>> {
    const thread = await readThread(id);
    const saved = await call<SavedState | null>("load_agent_checkpoint", { p_thread_id: id });
    if (!saved) return { thread, state: null, raw: null, continuable: thread.format_version === kind.formatVersion };
    const raw = Object.fromEntries(
      Object.entries(saved.checkpoint?.channel_values ?? {}).filter(([channel]) => Object.hasOwn(kind.state.shape, channel)),
    );
    let continuable = thread.format_version === kind.formatVersion;
    try {
      if (continuable) check(saved);
    } catch {
      continuable = false;
    }
    return { thread, state: continuable ? (raw as State) : null, raw, continuable };
  }

  const waitingFor = (state: StateSnapshot) =>
    state.tasks.flatMap((task) => task.interrupts).map((interrupt) => interrupt.value as Pending)[0];

  // `next` leaves out a step whose result is saved but not yet applied; `tasks` still has it.
  const ended = (state: StateSnapshot) => state.tasks.length === 0;

  /** Works through the accepted input of a leased thread, from wherever an earlier attempt stopped. */
  async function run(thread: AgentThread, leaseToken: string, modelAllowed: boolean) {
    const lease = { p_thread_id: thread.id, p_lease_token: leaseToken };
    try {
      const graph = kind.build({ checkpointer: new WorkspaceCheckpointSaver({ scope, leaseToken, check }), modelAllowed });
      const config = {
        configurable: { thread_id: thread.id },
        durability: "sync",
        signal: AbortSignal.timeout(kind.turnTimeoutMs),
      };
      let state = await graph.getState(config);
      // With only the input saved LangGraph names no next step, so that case starts again from the stored input.
      const started = state.metadata !== undefined && state.metadata.source !== "input";
      const waiting = waitingFor(state);
      // A pause other than the one replied to means the reply was applied and only the end of the turn was lost.
      if (!started) await graph.invoke(thread.pending_input, config);
      else if (waiting && waiting.id === thread.pending?.id) await graph.invoke(new Command({ resume: thread.pending_input }), config);
      else if (!waiting && !ended(state)) await graph.invoke(null, config);
      state = await graph.getState(config);
      const pending = waitingFor(state);
      if (!pending && !ended(state)) throw new Error("The agent stopped before it finished or paused.");
      await call("complete_agent_turn", {
        ...lease,
        p_status: pending ? "waiting" : "finished",
        p_pending: pending ? toPlainJson(pending, "pending") : null,
        p_result: null,
        p_ttl_seconds: kind.ttlSeconds,
      });
    } catch (error) {
      // The input stays stored; giving the lease back lets the next request continue without waiting for it to expire.
      await call("release_agent_turn", lease).catch(() => undefined);
      throw error;
    }
  }

  async function advance(id: string, reply: Reply | null): Promise<AgentThreadView<State>> {
    const before = await readThread(id);
    if (before.format_version !== kind.formatVersion) {
      throw new AgentThreadError("cannot-continue", "This conversation was saved by another version and cannot be continued.");
    }
    const begun = await call<Begun>("begin_agent_turn", {
      p_thread_id: id,
      p_reply_to: reply?.reply_to ?? null,
      p_input: reply ? toPlainJson(reply.input, "input") : null,
      p_uses_model: reply?.usesModel ?? false,
      p_lease_seconds: kind.leaseSeconds,
    });
    if (begun.outcome === "not-found") throw notFound();
    if (begun.outcome === "started" || begun.outcome === "recovered") {
      await run(threadSchema.parse(begun.thread), begun.lease_token!, begun.model_allowed === true);
    }
    const mine = !reply || begun.outcome === "started" || begun.outcome === "applied" || begun.same_input === true;
    if (!mine) throw new AgentThreadError("question-changed", "This question has already been answered.");
    return read(id);
  }

  return {
    read,

    /** Starts a conversation, or returns the one this caller reference already has. The input is accepted at once. */
    async start(options: { callerRef: string; title: string; input: z.infer<z.ZodObject<Shape>> | State; usesModel: boolean }) {
      const { thread } = await call<{ thread: unknown }>("create_agent_thread", {
        p_kind: kind.kind,
        p_caller_ref: options.callerRef,
        p_title: options.title,
        p_format_version: kind.formatVersion,
        p_input: toPlainJson(options.input, "input"),
        p_uses_model: options.usesModel,
        p_ttl_seconds: kind.ttlSeconds,
      });
      return advance(threadSchema.parse(thread).id, null);
    },

    /** Applies one reply and runs to the next pause or the end. A repeat of an applied reply changes nothing. */
    reply: (id: string, reply: Reply) => advance(id, reply),

    /** Continues an accepted input whose turn was lost. Does nothing when there is none. */
    recover: (id: string) => advance(id, null),

    /** This workspace's unexpired conversations, last active first. */
    async list(): Promise<AgentThread[]> {
      return z.array(threadSchema).parse(await call("list_agent_threads", { p_kind: kind.kind }));
    },

    /** Removes the conversation and all of its saved state. */
    async remove(id: string): Promise<void> {
      await readThread(id);
      await call("delete_agent_thread", { p_thread_id: id });
    },
  };
}
