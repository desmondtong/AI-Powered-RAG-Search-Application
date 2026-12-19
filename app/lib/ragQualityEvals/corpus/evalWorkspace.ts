import { getSupabaseAdminClient } from "../../supabaseServer";
import { serviceWorkspace, type WorkspaceContext } from "../../workspace";
import type { EvalWorkspacePort } from "./commands";

/** The evaluation workspace's context: service role, confined to that workspace. */
export function evalWorkspace(workspaceId: string): WorkspaceContext {
  return serviceWorkspace("eval", workspaceId);
}

/** Creates an `eval` workspace (24-hour expiry) and removes it after teardown. */
export function defaultEvalWorkspacePort(client = getSupabaseAdminClient()): EvalWorkspacePort {
  return {
    async create() {
      const { data, error } = await client.rpc("create_eval_workspace");
      if (error || typeof data !== "string") throw new Error(`Could not create the evaluation workspace: ${error?.message ?? "no id returned"}`);
      return data;
    },
    async remove(workspaceId) {
      const { error } = await client.rpc("delete_workspace", { p_workspace_id: workspaceId });
      if (error) throw new Error(`Could not delete evaluation workspace ${workspaceId}: ${error.message}`);
    },
  };
}
