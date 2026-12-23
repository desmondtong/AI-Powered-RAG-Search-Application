/**
 * Static check behind the isolation test: every direct query on a workspace table names `workspace_id`, and every call
 * to a workspace-scoped database function passes `p_workspace_id`. On the owner path the service role bypasses RLS,
 * so this filter is the only lock; the check keeps a new query from forgetting it.
 */

export const WORKSPACE_TABLES = [
  "experience_sources",
  "experience_extractions",
  "experience_revisions",
  "experience_revision_parents",
  "experience_index_staging",
  "parent_documents",
  "document_chunks",
  "agent_threads",
  "agent_checkpoints",
  "agent_checkpoint_writes",
] as const;

/** Public database functions that take `p_workspace_id` (see the workspace-isolation and agent-threads migrations). */
export const WORKSPACE_FUNCTIONS = [
  "reserve_experience_source",
  "reconcile_experience_source_storage",
  "acquire_experience_source_execution",
  "complete_experience_source_execution",
  "update_experience_revision_draft",
  "approve_experience_revision",
  "create_experience_draft_from_approved",
  "stage_experience_embeddings",
  "publish_experience_revision",
  "delete_experience_source",
  "match_approved_experience_chunks",
  "match_approved_experience_chunks_hybrid",
  "read_approved_experience_passages",
  "create_agent_thread",
  "begin_agent_turn",
  "save_agent_checkpoint",
  "save_agent_writes",
  "complete_agent_turn",
  "release_agent_turn",
  "delete_agent_thread",
  "read_agent_thread",
  "list_agent_threads",
  "load_agent_checkpoint",
] as const;

export interface UnscopedCall {
  kind: "table" | "function";
  name: string;
  line: number;
}

/** The text of the statement that starts at `start`: up to the first `;` outside brackets and strings. */
function statementFrom(source: string, start: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === "\\") index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "(" || char === "{" || char === "[") depth += 1;
    else if (char === ")" || char === "}" || char === "]") {
      depth -= 1;
      if (depth < 0) return source.slice(start, index);
    } else if (char === ";" && depth === 0) return source.slice(start, index);
  }
  return source.slice(start);
}

/** The argument list of the call whose opening parenthesis is at `open`. */
function callArguments(source: string, open: number): string {
  return statementFrom(source, open + 1);
}

function lineOf(source: string, index: number) {
  return source.slice(0, index).split("\n").length;
}

/**
 * Finds `.from("<workspace table>")` statements that never mention `workspace_id` (a filter, or the column in an inserted
 * row) and `.rpc("<workspace function>", …)` calls whose arguments omit `p_workspace_id`.
 */
export function findUnscopedCalls(source: string): UnscopedCall[] {
  const found: UnscopedCall[] = [];
  const tables = new Set<string>(WORKSPACE_TABLES);
  const functions = new Set<string>(WORKSPACE_FUNCTIONS);
  for (const match of source.matchAll(/\.from\(\s*["'`]([a-z_]+)["'`]\s*\)/g)) {
    if (!tables.has(match[1])) continue;
    if (!statementFrom(source, match.index!).includes("workspace_id")) {
      found.push({ kind: "table", name: match[1], line: lineOf(source, match.index!) });
    }
  }
  for (const match of source.matchAll(/\.rpc\(\s*["'`]([a-z_]+)["'`]/g)) {
    if (!functions.has(match[1])) continue;
    const open = match.index! + match[0].indexOf("(");
    if (!callArguments(source, open).includes("p_workspace_id")) {
      found.push({ kind: "function", name: match[1], line: lineOf(source, match.index!) });
    }
  }
  return found;
}
