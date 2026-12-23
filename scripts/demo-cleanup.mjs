// Removes expired demo and evaluation workspaces: their stored files, their rows, and the anonymous visitor's auth
// user. Expired saved conversations of any workspace, the owner's included, are removed too. A workspace's demo visit
// record is kept; visit records and daily refusal counts are pruned after 365 days. Runs as the Cloud Run Job `jd-fit-demo-cleanup` (hourly, from Cloud Scheduler) with the service-role key, so the
// public demo service never holds that key. Idempotent: a rerun, or a run after a partial failure, finishes the work and
// otherwise does nothing.
//
//   node scripts/demo-cleanup.mjs          (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
import { pathToFileURL } from "node:url";

export const BUCKET = "experience-sources";
const REMOVE_BATCH = 100;

function failure(step, error) {
  return new Error(`${step}: ${error?.message ?? String(error)}`);
}

function isMissingUser(error) {
  return error?.status === 404 || error?.code === "user_not_found";
}

/** Cleans up one expired workspace; every step tolerates having already run. */
async function cleanWorkspace(client, workspace) {
  const listed = await client.rpc("list_workspace_storage_objects", { p_workspace_id: workspace.id });
  if (listed.error) throw failure("list files", listed.error);
  const names = (listed.data ?? []).map((row) => row.name);
  for (let start = 0; start < names.length; start += REMOVE_BATCH) {
    const removed = await client.storage.from(BUCKET).remove(names.slice(start, start + REMOVE_BATCH));
    if (removed.error) throw failure("remove files", removed.error);
  }

  const deleted = await client.rpc("delete_workspace", { p_workspace_id: workspace.id });
  if (deleted.error) throw failure("delete rows", deleted.error);

  if (workspace.auth_user_id) {
    const user = await client.auth.admin.deleteUser(workspace.auth_user_id);
    if (user.error && !isMissingUser(user.error)) throw failure("delete visitor", user.error);
  }
  return { workspace_id: workspace.id, kind: workspace.kind, files: names.length, sources: deleted.data?.sources ?? 0 };
}

/**
 * One cleanup pass. Returns what was removed and what failed; a failed workspace is retried by the next run. Demo
 * analytics past retention and expired saved conversations are pruned last; each failure is reported in its own result
 * (`prune`, `conversations`) and leaves the others as they are.
 */
export async function runCleanup(client) {
  const expired = await client.rpc("list_expired_workspaces");
  if (expired.error) throw failure("list expired workspaces", expired.error);
  const cleaned = [];
  const failed = [];
  for (const workspace of expired.data ?? []) {
    try {
      cleaned.push(await cleanWorkspace(client, workspace));
    } catch (error) {
      failed.push({ workspace_id: workspace.id, error: error.message });
    }
  }
  return { cleaned, failed, conversations: await pruneConversations(client), prune: await pruneAnalytics(client) };
}

/** Deletes expired saved conversations with their state (prune_agent_threads). Files saved from them are kept. */
async function pruneConversations(client) {
  try {
    const pruned = await client.rpc("prune_agent_threads");
    if (pruned.error) throw failure("prune conversations", pruned.error);
    return { removed: pruned.data ?? 0 };
  } catch (error) {
    return { error: error.message };
  }
}

/** Deletes demo visit records and daily refusal counts older than the retention period (prune_demo_analytics). */
async function pruneAnalytics(client) {
  try {
    const pruned = await client.rpc("prune_demo_analytics");
    if (pruned.error) throw failure("prune analytics", pruned.error);
    return { visits: pruned.data?.visits ?? 0, days: pruned.data?.days ?? 0 };
  } catch (error) {
    return { error: error.message };
  }
}

/**
 * The few Supabase calls the job makes, over plain HTTP: the standalone image bundles the app's Supabase client into
 * its server chunks, so there is no client library to import here. Same shapes as the client library's results.
 */
export function restClient(url, key, fetchImpl = fetch) {
  const base = url.replace(/\/+$/, "");
  const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  async function call(method, path, body) {
    const response = await fetchImpl(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!response.ok) {
      return { data: null, error: { status: response.status, code: data?.code ?? data?.error_code, message: data?.message ?? data?.msg ?? text } };
    }
    return { data, error: null };
  }
  return {
    rpc: (fn, args = {}) => call("POST", `/rest/v1/rpc/${fn}`, args),
    storage: { from: (bucket) => ({ remove: (names) => call("DELETE", `/storage/v1/object/${encodeURIComponent(bucket)}`, { prefixes: names }) }) },
    auth: { admin: { deleteUser: (id) => call("DELETE", `/auth/v1/admin/users/${encodeURIComponent(id)}`) } },
  };
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const result = await runCleanup(restClient(url, key));
  console.log(JSON.stringify({ cleaned: result.cleaned.length, failed: result.failed, workspaces: result.cleaned, conversations: result.conversations, prune: result.prune }));
  if (result.failed.length > 0 || result.conversations.error || result.prune.error) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(JSON.stringify({ error: error.message }));
    process.exitCode = 1;
  });
}
