import { tool, type StructuredToolInterface } from "@langchain/core/tools";
import { z } from "zod";
import {
  JD_FIT_INVESTIGATION_MATCHES,
  JD_FIT_INVESTIGATION_RESULT_CHARACTERS,
  JD_FIT_MATCH_THRESHOLD,
  JD_FIT_MAX_RATIONALE_CHARACTERS,
  JD_FIT_SEARCH_DEPTH,
} from "../config";
import { JD_FIT_FIT_LABELS, JD_FIT_MAX_KEY_TERMS, JdFitError, type JdFitInvestigationStep, type JdFitRequirement } from "../contracts";
import { computeYearsFact } from "../facts";
import type { JdFitDeadline } from "../generation";
import { showPassages, type InvestigationEvidence, type ShownPassages } from "./evidence";

/**
 * The investigator's tools (design D5). Every lookup is a read over the request's workspace-bound helpers. No argument
 * names a workspace, source or revision, and strict schemas reject any extra field.
 */
const LOOKUPS = {
  search_evidence: {
    description:
      "Search the candidate's approved experience with your own query. Returns the best matching passages with handles you can cite. Use key_terms for exact tool, product or credential names.",
    schema: z
      .object({
        query: z.string().trim().min(1).max(300),
        key_terms: z.array(z.string().trim().min(1).max(80)).max(JD_FIT_MAX_KEY_TERMS).default([]),
      })
      .strict(),
  },
  list_experiences: {
    description: "List every experience of the candidate with title, type, organization, role, period and technologies. An overview only: it has no citable passages.",
    schema: z.object({}).strict(),
  },
  read_experience: {
    description: "Read every passage of one experience you have already been shown, by its label such as X3. Use it to check what one piece of work does and does not include.",
    schema: z.object({ experience: z.string().regex(/^X[1-9]\d*$/) }).strict(),
  },
  compute_years: {
    description: "Compute the total years across every experience that names a term, such as a technology, counting overlaps once. The result cannot be cited.",
    schema: z.object({ term: z.string().trim().min(1).max(80) }).strict(),
  },
} as const;

export type LookupName = keyof typeof LOOKUPS;

export const SUBMIT_TOOL = "submit_assessment";
export const SubmissionSchema = z
  .object({
    fit: z.enum(JD_FIT_FIT_LABELS),
    rationale: z.string().trim().min(1).max(JD_FIT_MAX_RATIONALE_CHARACTERS),
    evidence_handles: z.array(z.string().regex(/^E[1-9]\d*$/)),
  })
  .strict();
export type Submission = z.infer<typeof SubmissionSchema>;

/** Declarations only: the graph runs the lookups itself, so LangChain never executes a tool. */
function declare(name: string, description: string, schema: z.ZodObject): StructuredToolInterface {
  return tool(async () => "", { name, description, schema }) as unknown as StructuredToolInterface;
}

export const SUBMIT_DECLARATION = declare(
  SUBMIT_TOOL,
  "Submit your final assessment of the requirement. Call it alone, as soon as the evidence settles the requirement.",
  SubmissionSchema,
);
export const TOOL_DECLARATIONS: StructuredToolInterface[] = [
  ...Object.entries(LOOKUPS).map(([name, { description, schema }]) => declare(name, description, schema)),
  SUBMIT_DECLARATION,
];

export interface LookupResult {
  /** What the agent receives, as JSON text. */
  content: string;
  handles: string[];
  labels: string[];
  /** The trail entry, or null when nothing was looked up. */
  step: JdFitInvestigationStep | null;
}

export function toolError(message: string): LookupResult {
  return { content: JSON.stringify({ error: message }), handles: [], labels: [], step: null };
}

export function argumentIssues(error: z.ZodError) {
  return error.issues.map((issue) => `${issue.path.join(".") || "arguments"}: ${issue.message}`).join("; ");
}

/** Room for the fields around the passages, so the whole result stays inside the cap. */
const PASSAGE_CHARACTERS = JD_FIT_INVESTIGATION_RESULT_CHARACTERS - 400;

function passagesContent(shown: ShownPassages) {
  return JSON.stringify({
    experiences: shown.experiences,
    ...(shown.notShown > 0 ? { truncated: `${shown.notShown} more passages did not fit and are not shown. Search for something more specific to see them.` } : {}),
  });
}

export interface LookupContext {
  evidence: InvestigationEvidence;
  deadline: JdFitDeadline;
  requirement: JdFitRequirement;
  /** Experience labels this investigation has been shown. */
  shownLabels: ReadonlySet<string>;
  now: number;
}

async function runLookup(name: LookupName, args: unknown, context: LookupContext): Promise<LookupResult> {
  const parsed = LOOKUPS[name].schema.safeParse(args ?? {});
  if (!parsed.success) return toolError(`Invalid arguments. ${argumentIssues(parsed.error)}`);
  const { evidence, deadline } = context;

  if (name === "search_evidence") {
    const { query, key_terms } = parsed.data as z.infer<(typeof LOOKUPS)["search_evidence"]["schema"]>;
    const hits = await deadline.race(
      evidence.reads.search(query, {
        matchCount: JD_FIT_INVESTIGATION_MATCHES,
        matchThreshold: JD_FIT_MATCH_THRESHOLD,
        searchDepth: JD_FIT_SEARCH_DEPTH,
        keyTerms: key_terms,
      }),
      "investigation",
    );
    const shown = showPassages(evidence, await evidence.toRecords(hits.slice(0, JD_FIT_INVESTIGATION_MATCHES), deadline), PASSAGE_CHARACTERS);
    return { content: passagesContent(shown), handles: shown.handles, labels: shown.labels, step: { tool: name, detail: query, result_count: shown.handles.length } };
  }

  if (name === "read_experience") {
    const { experience: label } = parsed.data as z.infer<(typeof LOOKUPS)["read_experience"]["schema"]>;
    const experience = context.shownLabels.has(label) ? evidence.experienceByLabel(label) : undefined;
    if (!experience) return toolError(`${label} has not been shown to you. Use a label from list_experiences or a search result.`);
    const hits = await deadline.race(
      evidence.reads.readPassages([{ revision_id: experience.revision_id, logical_experience_id: experience.logical_experience_id }]),
      "investigation",
    );
    const records = await evidence.toRecords(hits, deadline);
    const shown = showPassages(evidence, records, PASSAGE_CHARACTERS);
    return {
      content: passagesContent(shown),
      handles: shown.handles,
      labels: shown.labels,
      step: { tool: name, detail: records[0]?.passageContext?.experience_title ?? null, result_count: shown.handles.length },
    };
  }

  if (name === "list_experiences") {
    const all = await evidence.listExperiences(deadline);
    const listed: typeof all = [];
    let used = 0;
    for (const entry of all) {
      used += JSON.stringify(entry).length + 1;
      if (used > PASSAGE_CHARACTERS) break;
      listed.push(entry);
    }
    const cut = all.length - listed.length;
    return {
      content: JSON.stringify({ experiences: listed, ...(cut > 0 ? { truncated: `${cut} more experiences did not fit and are not shown. Use search_evidence to find them.` } : {}) }),
      handles: [],
      labels: listed.map((entry) => entry.experience),
      step: { tool: name, detail: null, result_count: listed.length },
    };
  }

  const { term } = parsed.data as z.infer<(typeof LOOKUPS)["compute_years"]["schema"]>;
  const fact = computeYearsFact(
    { ...context.requirement, category: "years-of-experience", years: { term, minimum: 0 } },
    await evidence.activeContent(deadline),
    context.now,
  );
  const experiences = (fact?.experiences ?? []).slice(0, 40).map((experience) => ({
    experience: evidence.label(experience).label,
    title: experience.title?.slice(0, 120) ?? null,
    counted: experience.counted,
  }));
  return {
    content: JSON.stringify({
      term,
      total_years: fact?.total_years ?? 0,
      counted_experiences: fact?.counted_experience_count ?? 0,
      experiences_with_unknown_period: fact?.unknown_period_count ?? 0,
      experiences,
    }),
    handles: [],
    labels: experiences.map((entry) => entry.experience),
    step: { tool: name, detail: term, result_count: fact?.experiences.length ?? 0 },
  };
}

/**
 * Runs one lookup. Bad arguments, unknown tools and failed reads come back as results the agent can react to; only a
 * spent deadline is thrown, and the graph turns that into a timed-out investigation.
 */
export async function lookup(name: string, args: unknown, context: LookupContext): Promise<LookupResult> {
  if (!Object.hasOwn(LOOKUPS, name)) return toolError(`Unknown tool ${JSON.stringify(name.slice(0, 80))}.`);
  try {
    return await runLookup(name as LookupName, args, context);
  } catch (error) {
    if (error instanceof JdFitError && error.code === "deadline-exceeded") throw error;
    return toolError("This lookup failed. Try another one, or submit from what you have seen.");
  }
}
