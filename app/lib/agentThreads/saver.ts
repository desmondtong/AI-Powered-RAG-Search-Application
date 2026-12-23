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

  async getTuple(config: RunnableConfig): Promise<CheckpointTuple | undefined> {
    const threadId = this.thread(config);
    const saved = await this.call<SavedState | null>("load_agent_checkpoint", { p_thread_id: threadId });
    const wanted = config.configurable?.checkpoint_id;
    if (!saved || (wanted && wanted !== saved.checkpoint_id)) return undefined;
    this.options.check?.(saved);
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

  async put(config: RunnableConfig, checkpoint: Checkpoint, metadata: CheckpointMetadata): Promise<RunnableConfig> {
    const threadId = this.thread(config);
    await this.call("save_agent_checkpoint", {
      p_thread_id: threadId,
      p_lease_token: this.lease(),
      p_checkpoint_id: checkpoint.id,
      p_checkpoint: toPlainJson(checkpoint, "checkpoint"),
      p_metadata: toPlainJson(metadata, "metadata"),
    });
    return { configurable: { thread_id: threadId, checkpoint_ns: "", checkpoint_id: checkpoint.id } };
  }

  async putWrites(config: RunnableConfig, writes: PendingWrite[], taskId: string, taskPath = ""): Promise<void> {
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
