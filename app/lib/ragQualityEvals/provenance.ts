import { execFileSync } from "node:child_process";
import type { InvestigatorModel } from "../jdFit/investigation/model";
import { RagEvalConfigurationError } from "./adapters";

/** Exact code a run used: the checked-out commit and whether the working tree had uncommitted changes. */
export interface GitProvenance {
  commit: string | null;
  dirty: boolean | null;
}

/** One model a run called, with every version the provider reported for it. */
export interface ModelUsage {
  /** What the call asked for, e.g. `gemini-flash-lite-latest`. */
  configured: string;
  /** Distinct `modelVersion` values the provider returned for those calls, in first-seen order. */
  reported: string[];
  calls: number;
}

export interface RunProvenance {
  git: GitProvenance;
  /** Decision runs refuse moving model aliases so their numbers stay reproducible. */
  decision_run: boolean;
  models: ModelUsage[];
}

export type GitRunner = (args: string[]) => string;

const defaultGitRunner: GitRunner = (args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

/** Reads the commit and dirty flag. Returns nulls outside a git checkout rather than failing the run. */
export function readGitProvenance(run: GitRunner = defaultGitRunner): GitProvenance {
  try {
    const commit = run(["rev-parse", "HEAD"]).trim();
    const status = run(["status", "--porcelain", "--untracked-files=no"]);
    return { commit: /^[0-9a-f]{40}$/.test(commit) ? commit : null, dirty: status.trim().length > 0 };
  } catch {
    return { commit: null, dirty: null };
  }
}

/** Collects the configured and provider-reported model of every call made through a wrapped client. */
export class ModelCallRecorder {
  private readonly usage = new Map<string, ModelUsage>();

  record(configured: string, reported: unknown) {
    const entry = this.usage.get(configured) ?? { configured, reported: [], calls: 0 };
    entry.calls += 1;
    if (typeof reported === "string" && reported.trim() && !entry.reported.includes(reported)) {
      entry.reported.push(reported);
    }
    this.usage.set(configured, entry);
  }

  /** Joins what another recorder saw. */
  add(models: ModelUsage[]) {
    for (const { configured, reported, calls } of models) {
      const entry = this.usage.get(configured) ?? { configured, reported: [], calls: 0 };
      entry.calls += calls;
      entry.reported.push(...reported.filter((name) => !entry.reported.includes(name)));
      this.usage.set(configured, entry);
    }
  }

  snapshot(): ModelUsage[] {
    return [...this.usage.values()].map((entry) => ({ ...entry, reported: [...entry.reported] })).sort((left, right) => left.configured.localeCompare(right.configured));
  }
}

interface GenerateContentClient<Request extends { model: string }, Response> {
  models: { generateContent(request: Request): Promise<Response> };
}

/** Wraps a Gemini-style client so every call's configured model and reported `modelVersion` are recorded. */
export function recordingModelClient<Request extends { model: string }, Response, Client extends GenerateContentClient<Request, Response>>(
  client: Client,
  recorder: ModelCallRecorder,
): Client {
  return {
    ...client,
    models: {
      ...client.models,
      generateContent: async (request: Request) => {
        const response = await client.models.generateContent(request);
        recorder.record(request.model, (response as { modelVersion?: unknown } | null | undefined)?.modelVersion);
        return response;
      },
    },
  } as Client;
}

/** Wraps the investigator's model so its calls and reported version join the run's provenance. */
export function recordingInvestigator(investigator: InvestigatorModel, configured: string, recorder: ModelCallRecorder): InvestigatorModel {
  return {
    invoke: async (request) => {
      const reply = await investigator.invoke(request);
      recorder.record(configured, reply.response_metadata?.model);
      return reply;
    },
  };
}

/** True for names a provider may repoint to a different model, such as `gemini-flash-lite-latest`. */
export function isMovingModelAlias(model: string) {
  return /(^|[-_.])latest($|[-_.])/i.test(model.trim());
}

/**
 * Decision runs must name exact model versions. Throws for a moving alias in a decision run; otherwise returns a
 * warning for each alias so ad hoc runs can still proceed.
 */
export function checkPinnedModels(models: Array<{ setting: string; model: string }>, decision: boolean): string[] {
  const aliases = models.filter((entry) => isMovingModelAlias(entry.model));
  if (decision && aliases.length > 0) {
    throw new RagEvalConfigurationError(
      `Refusing a decision run with moving model aliases: ${aliases.map((entry) => `${entry.setting}=${entry.model}`).join(", ")}. Pin each to an exact model version.`,
    );
  }
  return aliases.map((entry) => `${entry.setting}=${entry.model} is a moving alias; results may not be reproducible.`);
}
