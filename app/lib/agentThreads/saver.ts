import { BaseCheckpointSaver, type Checkpoint, type CheckpointMetadata, type CheckpointTuple } from "@langchain/langgraph";
import type { RunnableConfig } from "@langchain/core/runnables";
import { AgentThreadError, unwrap, type AgentThreadScope } from "./client";
import { toPlainJson } from "./plainJson";

type PendingWrite = Parameters<BaseCheckpointSaver["putWrites"]>[1][number];
type ListOptions = Parameters<BaseCheckpointSaver["list"]>[1];

/** Places LangGraph reserves for its own writes, so that they never collide with a task's ordinary ones. */
export const RESERVED_WRITE_INDEX: Readonly<Record<string, number>> = {
  __error__: -1,
  __scheduled__: -2,
  __interrupt__: -3,
  __resume__: -4,
};

export interface SavedState {
  checkpoint_id: string;
  checkpoint: Checkpoint;
  metadata: CheckpointMetadata;
  /** In the order LangGraph applies them: task path, task id, index. */
  writes: { task_id: string; channel: string; value: unknown }[];
}

export interface WorkspaceCheckpointSaverOptions {
  scope: AgentThreadScope;
  /** Set for a turn, from `begin_agent_turn`. Without it the saver can only read. */
  leaseToken?: string;
  /** Refuses state its agent could not have written, by throwing. Runs on every load, before the graph sees it. */
  check?: (state: SavedState) => void;
}

/**
 * LangGraph state in Supabase, confined to one workspace. It keeps only the latest checkpoint of a thread, stores
 * plain JSON and returns it as such: LangChain's object revival is never applied, because a visitor can save state
 * of their own making. Subgraphs with their own checkpoints are not supported.
 */
export class WorkspaceCheckpointSaver extends BaseCheckpointSaver {
  private readonly options: WorkspaceCheckpointSaverOptions;
  /** Checkpoints known to be in the database, and those a step's writes wait for. */
  private readonly stored = new Map<string, PromiseWithResolvers<void>>();
  /** The writes of each checkpoint's step that are on their way. */
  private readonly writing = new Map<string, Promise<void>[]>();
  private failure: { error: unknown } | null = null;

  constructor(options: WorkspaceCheckpointSaverOptions) {
    super();
    this.options = options;
  }

  private call<T>(name: string, args: Record<string, unknown>) {
    const { client, workspaceId } = this.options.scope;
    return unwrap<T>(client.rpc(name, { p_workspace_id: workspaceId, ...args }));
  }

  private thread(config: RunnableConfig) {
    const { thread_id: threadId, checkpoint_ns: namespace } = config.configurable ?? {};
    if (typeof threadId !== "string" || threadId === "") throw new Error("A saved conversation needs a thread_id.");
    if (namespace) throw new Error("Saved conversations do not support subgraph checkpoints.");
    return threadId;
  }

  private lease() {
    if (!this.options.leaseToken) throw new AgentThreadError("lease-lost", "State can be saved only during a turn.");
    return this.options.leaseToken;
  }

  private storedCheckpoint(id: string) {
    let entry = this.stored.get(id);
    if (!entry) {
      entry = Promise.withResolvers<void>();
      entry.promise.catch(() => undefined);
      if (this.failure) entry.reject(this.failure.error);
      this.stored.set(id, entry);
    }
    return entry;
  }

  async getTuple(config: RunnableConfig): Promise<CheckpointTuple | undefined> {
    const threadId = this.thread(config);
    const saved = await this.call<SavedState | null>("load_agent_checkpoint", { p_thread_id: threadId });
    const wanted = config.configurable?.checkpoint_id;
    if (!saved || (wanted && wanted !== saved.checkpoint_id)) return undefined;
    this.options.check?.(saved);
    this.storedCheckpoint(saved.checkpoint_id).resolve();
    return {
      config: { configurable: { thread_id: threadId, checkpoint_ns: "", checkpoint_id: saved.checkpoint_id } },
      checkpoint: saved.checkpoint,
      metadata: saved.metadata,
      pendingWrites: saved.writes.map((write): [string, string, unknown] => [write.task_id, write.channel, write.value]),
    };
  }

  /** At most the latest checkpoint: no history is kept. */
  async *list(config: RunnableConfig, options?: ListOptions): AsyncGenerator<CheckpointTuple> {
    if (options?.before || options?.filter || (options?.limit !== undefined && options.limit <= 0)) return;
    const tuple = await this.getTuple(config);
    if (tuple) yield tuple;
  }

  /**
   * LangGraph saves a checkpoint and the writes of its step at the same time, but the database takes writes only for
   * the checkpoint it holds. So writes wait for their checkpoint, and the next checkpoint waits for those writes.
   */
  async put(config: RunnableConfig, checkpoint: Checkpoint, metadata: CheckpointMetadata): Promise<RunnableConfig> {
    const threadId = this.thread(config);
    try {
      await Promise.all(this.writing.get(config.configurable?.checkpoint_id) ?? []);
      await this.call("save_agent_checkpoint", {
        p_thread_id: threadId,
        p_lease_token: this.lease(),
        p_checkpoint_id: checkpoint.id,
        p_checkpoint: toPlainJson(checkpoint, "checkpoint"),
        p_metadata: toPlainJson(metadata, "metadata"),
      });
    } catch (error) {
      // LangGraph saves no later checkpoint after a failed one, so nothing may keep waiting for it.
      this.failure = { error };
      for (const entry of this.stored.values()) entry.reject(error);
      throw error;
    }
    this.storedCheckpoint(checkpoint.id).resolve();
    return { configurable: { thread_id: threadId, checkpoint_ns: "", checkpoint_id: checkpoint.id } };
  }

  putWrites(config: RunnableConfig, writes: PendingWrite[], taskId: string, taskPath = ""): Promise<void> {
    const id = String(config.configurable?.checkpoint_id);
    const saving = this.storedCheckpoint(id).promise.then(() => this.saveWrites(config, writes, taskId, taskPath));
    this.writing.set(id, [...(this.writing.get(id) ?? []), saving]);
    return saving;
  }

  private async saveWrites(config: RunnableConfig, writes: PendingWrite[], taskId: string, taskPath: string): Promise<void> {
    await this.call("save_agent_writes", {
      p_thread_id: this.thread(config),
      p_lease_token: this.lease(),
      p_checkpoint_id: config.configurable?.checkpoint_id,
      p_task_id: taskId,
      p_task_path: taskPath,
      p_writes: writes.map(([channel, value], index) => ({
        idx: RESERVED_WRITE_INDEX[channel as string] ?? index,
        channel,
        value: toPlainJson(value, `write to ${String(channel)}`),
      })),
    });
  }

  async deleteThread(threadId: string): Promise<void> {
    await this.call("delete_agent_thread", { p_thread_id: threadId });
  }
}
