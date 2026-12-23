import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { AgentThreadClient } from "./client";

/**
 * The agent-threads migration's functions in memory, for tests and offline evaluations. The SQL is the reference;
 * `supabase/checks/agent_threads.sql` checks the same rules there. With a file, every call reads and writes it, so
 * that separate processes share one store.
 */
interface ThreadRow {
  id: string;
  workspace_id: string;
  kind: string;
  caller_ref: string;
  title: string;
  format_version: number;
  status: "running" | "waiting" | "finished" | "failed";
  turn: number;
  model_turns: number;
  pending: { id: string } | null;
  pending_input: unknown;
  input_uses_model: boolean;
  last_reply_to: string | null;
  last_input_md5: string | null;
  lease_token: string | null;
  lease_expires_at: string | null;
  result: unknown;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

interface WriteRow {
  checkpoint_id: string;
  task_id: string;
  idx: number;
  task_path: string;
  channel: string;
  value: unknown;
}

export interface StoreData {
  threads: Record<string, ThreadRow>;
  checkpoints: Record<string, { checkpoint_id: string; checkpoint: Record<string, unknown>; metadata: unknown }>;
  writes: Record<string, WriteRow[]>;
}

type Args = Record<string, unknown>;

/** Key order does not matter in `jsonb`. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item);
}

const byCodePoint = (a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b));

export class FakeThreadStore implements AgentThreadClient {
  data: StoreData = { threads: {}, checkpoints: {}, writes: {} };
  calls: { name: string; args: Args }[] = [];
  now = () => Date.now();
  /** Runs before each call; throwing stands for a lost instance or a failed request. */
  before: (name: string, args: Args) => void | Promise<void> = () => undefined;
  /** Runs after each call took effect; throwing stands for a response that never arrived. */
  after: (name: string) => void = () => undefined;
  /** Model turns left, as the demo's database limit; unlimited like the owner's by default. */
  modelTurns = Number.POSITIVE_INFINITY;

  constructor(private readonly file?: string) {}

  async rpc(name: string, args: Args) {
    await this.before(name, args);
    if (this.file && existsSync(this.file)) this.data = JSON.parse(readFileSync(this.file, "utf8")) as StoreData;
    // What a real client sends and receives has been through JSON.
    const sent = JSON.parse(JSON.stringify(args)) as Args;
    this.calls.push({ name, args: sent });
    let result: { data: unknown; error: { message: string } | null };
    try {
      const handler = (this.handlers as Record<string, (input: Args) => unknown>)[name];
      if (!handler) throw new Error(`Unknown function ${name}`);
      const data = JSON.parse(JSON.stringify(handler(sent) ?? null)) as unknown;
      if (this.file) writeFileSync(this.file, JSON.stringify(this.data));
      result = { data, error: null };
    } catch (error) {
      result = { data: null, error: { message: (error as Error).message } };
    }
    this.after(name);
    return result;
  }

  private view(row: ThreadRow) {
    const { lease_token, last_input_md5, last_reply_to, workspace_id, ...rest } = row;
    void [lease_token, last_input_md5, last_reply_to, workspace_id];
    return rest;
  }

  private live(args: Args) {
    const row = this.data.threads[args.p_thread_id as string];
    return row && row.workspace_id === args.p_workspace_id && Date.parse(row.expires_at) > this.now() ? row : undefined;
  }

  private leased(args: Args) {
    const row = this.data.threads[args.p_thread_id as string];
    if (
      !row || row.workspace_id !== args.p_workspace_id || row.status !== "running" || !row.lease_token
      || row.lease_token !== args.p_lease_token || Date.parse(row.lease_expires_at!) <= this.now()
    ) throw new Error("agent-lease-lost");
    return row;
  }

  private expiry(args: Args) {
    return new Date(this.now() + (args.p_ttl_seconds as number) * 1000).toISOString();
  }

  private lease(row: ThreadRow, seconds: number) {
    const allowed = row.input_uses_model && this.modelTurns > 0;
    if (allowed) {
      this.modelTurns -= 1;
      row.model_turns += 1;
    }
    row.lease_token = randomUUID();
    row.lease_expires_at = new Date(this.now() + seconds * 1000).toISOString();
    return { lease_token: row.lease_token, model_allowed: allowed, thread: this.view(row) };
  }

  private drop(id: string) {
    delete this.data.threads[id];
    delete this.data.checkpoints[id];
    delete this.data.writes[id];
  }

  private readonly md5 = (value: unknown) => createHash("md5").update(canonical(value)).digest("hex");

  private readonly handlers = {
    create_agent_thread: (args: Args) => {
      const rows = Object.values(this.data.threads).filter((row) => row.workspace_id === args.p_workspace_id);
      const same = rows.find((row) => row.kind === args.p_kind && row.caller_ref === args.p_caller_ref);
      if (same && Date.parse(same.expires_at) > this.now()) return { created: false, thread: this.view(same) };
      if (same) this.drop(same.id);
      const open = rows.filter((row) => Date.parse(row.expires_at) > this.now() && ["running", "waiting"].includes(row.status));
      if (open.length >= 10) throw new Error("agent-thread-limit");
      const at = new Date(this.now()).toISOString();
      const row: ThreadRow = {
        id: randomUUID(), workspace_id: args.p_workspace_id as string, kind: args.p_kind as string,
        caller_ref: args.p_caller_ref as string, title: args.p_title as string, format_version: args.p_format_version as number,
        status: "running", turn: 0, model_turns: 0, pending: null, pending_input: args.p_input,
        input_uses_model: args.p_uses_model as boolean, last_reply_to: null, last_input_md5: null, lease_token: null,
        lease_expires_at: null, result: null, expires_at: this.expiry(args), created_at: at, updated_at: at,
      };
      this.data.threads[row.id] = row;
      return { created: true, thread: this.view(row) };
    },
    begin_agent_turn: (args: Args) => {
      const row = this.live(args);
      if (!row) return { outcome: "not-found" };
      const waitingId = row.pending?.id ?? null;
      if (row.status === "running") {
        const same = args.p_input !== null && args.p_reply_to === waitingId && canonical(args.p_input) === canonical(row.pending_input);
        if (row.lease_expires_at && Date.parse(row.lease_expires_at) > this.now()) {
          return { outcome: "busy", same_input: same, thread: this.view(row) };
        }
        return { outcome: "recovered", same_input: same, ...this.lease(row, args.p_lease_seconds as number) };
      }
      if (args.p_input === null) return { outcome: "idle", thread: this.view(row) };
      if (row.status !== "waiting" || args.p_reply_to !== waitingId) {
        const applied = args.p_reply_to === row.last_reply_to && this.md5(args.p_input) === row.last_input_md5;
        return { outcome: applied ? "applied" : "stale", thread: this.view(row) };
      }
      row.status = "running";
      row.pending_input = args.p_input;
      row.input_uses_model = args.p_uses_model as boolean;
      return { outcome: "started", ...this.lease(row, args.p_lease_seconds as number) };
    },
    save_agent_checkpoint: (args: Args) => {
      const { id } = this.leased(args);
      const checkpoint_id = args.p_checkpoint_id as string;
      this.data.checkpoints[id] = { checkpoint_id, checkpoint: args.p_checkpoint as Record<string, unknown>, metadata: args.p_metadata };
      this.data.writes[id] = (this.data.writes[id] ?? []).filter((write) => write.checkpoint_id === checkpoint_id);
    },
    save_agent_writes: (args: Args) => {
      const { id } = this.leased(args);
      if (this.data.checkpoints[id]?.checkpoint_id !== args.p_checkpoint_id) throw new Error("agent-checkpoint-superseded");
      const rows = (this.data.writes[id] ??= []);
      for (const item of args.p_writes as { idx: number; channel: string; value: unknown }[]) {
        const row = { ...item, checkpoint_id: args.p_checkpoint_id as string, task_id: args.p_task_id as string, task_path: args.p_task_path as string };
        const at = rows.findIndex((old) => old.task_id === row.task_id && old.idx === row.idx);
        if (at < 0) rows.push(row);
        else if (row.idx < 0) rows[at] = row;
      }
    },
    complete_agent_turn: (args: Args) => {
      const row = this.leased(args);
      Object.assign(row, {
        status: args.p_status, turn: row.turn + 1, last_reply_to: row.pending?.id ?? null, last_input_md5: this.md5(row.pending_input),
        pending: args.p_status === "waiting" ? args.p_pending : null, pending_input: null, lease_token: null,
        lease_expires_at: null, result: args.p_result, expires_at: this.expiry(args), updated_at: new Date(this.now()).toISOString(),
      });
      return this.view(row);
    },
    release_agent_turn: (args: Args) => {
      const row = this.data.threads[args.p_thread_id as string];
      if (row?.workspace_id === args.p_workspace_id && row.lease_token === args.p_lease_token) row.lease_token = row.lease_expires_at = null;
    },
    delete_agent_thread: (args: Args) => {
      const row = this.data.threads[args.p_thread_id as string];
      if (row?.workspace_id !== args.p_workspace_id) return false;
      this.drop(row.id);
      return true;
    },
    read_agent_thread: (args: Args) => {
      const row = this.live(args);
      return row ? this.view(row) : null;
    },
    list_agent_threads: (args: Args) =>
      Object.values(this.data.threads)
        .filter((row) => row.workspace_id === args.p_workspace_id && row.kind === args.p_kind && Date.parse(row.expires_at) > this.now())
        .sort((a, b) => byCodePoint(b.updated_at, a.updated_at) || byCodePoint(a.id, b.id))
        .map((row) => this.view(row)),
    load_agent_checkpoint: (args: Args) => {
      const row = this.live(args);
      const saved = row && this.data.checkpoints[row.id];
      if (!saved) return null;
      const writes = [...(this.data.writes[row.id] ?? [])]
        .sort((a, b) => byCodePoint(a.task_path, b.task_path) || byCodePoint(a.task_id, b.task_id) || a.idx - b.idx)
        .map(({ task_id, channel, value }) => ({ task_id, channel, value }));
      return { ...saved, writes };
    },
  };
}
