import type { SupabaseClient } from "@supabase/supabase-js";
import { OWNER_WORKSPACE_ID } from "./constants";
import type { WorkspaceContext, WorkspaceScope } from "./context";

/** Workspace contexts around test fakes. Only tests import this module. */
export const TEST_WORKSPACE_ID = OWNER_WORKSPACE_ID;

export function testWorkspace(client: unknown, workspaceId: string = TEST_WORKSPACE_ID): WorkspaceContext {
  return { mode: "owner", workspaceId, client: client as SupabaseClient };
}

export function testScope<C>(client: C, workspaceId: string = TEST_WORKSPACE_ID): WorkspaceScope<C> {
  return { workspaceId, client };
}
