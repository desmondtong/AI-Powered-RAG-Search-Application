import type { SupabaseClient } from "@supabase/supabase-js";
import { FakeThreadStore } from "../agentThreads/testing";
import { buildInterviewNotes, type InterviewNotes } from "../experience/interviewNotes";
import { hashExperienceSourceBytes } from "../experience/sourceStorage";
import type { JdFitModelClient } from "../jdFit/generation";
import type { WorkspaceContext, WorkspaceMode } from "../workspace";
import type { InterviewDependencies } from "./index";

export const TEST_INTERVIEW_WORKSPACE = "a0000000-0000-4000-8000-00000000000a";

type Reply = Record<string, unknown> | string | Error;

/** Answers each call from the script; a function sees the prompt's data. */
export class ScriptedInterviewer implements JdFitModelClient {
  readonly prompts: Array<{ contents: string; system: string; data: Record<string, unknown> }> = [];
  constructor(private readonly script: Array<Reply | ((data: Record<string, unknown>) => Reply)>) {}

  models: JdFitModelClient["models"] = {
    generateContent: async (request) => {
      const data = JSON.parse(/BEGIN_INTERVIEW_JSON\n([\s\S]*?)\nEND_INTERVIEW_JSON/.exec(request.contents)![1]) as Record<string, unknown>;
      this.prompts.push({ contents: request.contents, system: String(request.config.systemInstruction), data });
      const next = this.script.shift();
      if (next === undefined) throw new Error("No scripted reply left.");
      const reply = typeof next === "function" ? next(data) : next;
      if (reply instanceof Error) throw reply;
      return { text: typeof reply === "string" ? reply : JSON.stringify(reply), candidates: [{ finishReason: "STOP" }] };
    },
  };
}

export const requirement = (n: number, text: string, extra: Record<string, unknown> = {}) => ({
  requirement_id: `R${n}`,
  text,
  importance: "required",
  category: "technical-skill",
  key_terms: [] as string[],
  years: null,
  label: "missing",
  ...extra,
});

/** One workspace with conversations, files and quota in memory. */
export function interviewBench(options: { mode?: WorkspaceMode; quota?: number } = {}) {
  const store = new FakeThreadStore();
  const files = new Map<string, { status: string; active_revision_id: string | null; paragraphs: string[]; deleted?: boolean }>();
  const quota = { used: 0 };
  const client = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name !== "consume_demo_quota") return store.rpc(name, args);
      if (quota.used >= (options.quota ?? Infinity)) return { data: { allowed: false, limit: "workspace" }, error: null };
      quota.used += 1;
      return { data: { allowed: true }, error: null };
    },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        in: async (_column: string, ids: string[]) => ({
          data: ids.flatMap((id) => {
            const file = files.get(id);
            return file && !file.deleted ? [{ id, status: file.status, active_revision_id: file.active_revision_id }] : [];
          }),
          error: null,
        }),
      };
      return query;
    },
  };
  const workspace: WorkspaceContext = { mode: options.mode ?? "owner", workspaceId: TEST_INTERVIEW_WORKSPACE, client: client as unknown as SupabaseClient };
  const saved: string[] = [];
  /** Like the upload service: equal bytes are the same file. */
  const saveNotes = async (notes: InterviewNotes) => {
    const file = buildInterviewNotes(notes);
    const id = `file-${hashExperienceSourceBytes(file.bytes).slice(-12)}`;
    if (!files.has(id)) files.set(id, { status: "uploaded", active_revision_id: null, paragraphs: file.paragraphs });
    saved.push(id);
    return { source_id: id };
  };
  const logs: string[] = [];
  const dependencies = (script: ConstructorParameters<typeof ScriptedInterviewer>[0] = [], extra: InterviewDependencies = {}) => {
    const scripted = new ScriptedInterviewer(script);
    return {
      scripted,
      enabled: true,
      client: () => scripted as JdFitModelClient,
      search: async () => [],
      readActiveContent: async () => [],
      saveNotes,
      now: () => new Date("2026-12-24T09:30:00.000Z"),
      log: (message: string) => void logs.push(message),
      ...extra,
    };
  };
  return { store, files, saved, quota, workspace, logs, dependencies };
}
