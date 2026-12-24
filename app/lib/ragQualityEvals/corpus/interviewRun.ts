/**
 * The live interview evaluation: the one evaluation that writes. It seeds the fixtures into an evaluation workspace it
 * creates itself, saves each person's notes there, approves and indexes them as parsed, runs the fit check, and removes
 * the workspace. A workspace this run did not create is refused before anything is written to it.
 */
import { interviewNotesContextLine, interviewNotesHeading, saveInterviewNotesSource, type InterviewNotes, type InterviewNotesContext } from "../../experience/interviewNotes";
import { getExperienceRevisionExport } from "../../experience/apiService";
import { readActiveApprovedContent } from "../../experience/approvedSearch";
import { JD_FIT_INVESTIGATOR_ENABLED, JD_FIT_MODEL, JD_FIT_REPORT_PROMPT_VERSION, JD_FIT_REQUIREMENT_PROMPT_VERSION } from "../../jdFit/config";
import type { JdFitModelClient } from "../../jdFit/generation";
import { getJdFitModelClient } from "../../jdFit/generation";
import { createInvestigatorModel } from "../../jdFit/investigation/model";
import { approvedExperiencePassageRead, approvedRevisionLabelLookup } from "../../jdFit/retrieval";
import { scopeOf } from "../../workspace";
import { RagEvalConfigurationError } from "../adapters";
import { identityKey } from "../anchors";
import type { RagEvalFixture } from "../fixtureSchema";
import { assertLiveProject, type RagEvalEnv } from "../guards";
import { GAP_INTERVIEW_PROMPT_VERSION } from "../../gapInterview/config";
import type { InterviewRequirement } from "../../gapInterview";
import { runAgent } from "../interview/agent";
import { completeNotes, runForm, type InterviewOutcome, type LiveInterviewArm } from "../interview/arms";
import { createInterviewee } from "../interview/interviewee";
import type { LabelsByRequirement } from "../interview/measures";
import { buildInterviewReport, type InterviewRawRecord, type InterviewReport } from "../interview/report";
import { defaultLiveReadPort, liveRunModels, preflightLiveCorpus, seededSourceSearch } from "../live";
import type { CorpusManifest, ManifestStore } from "../manifest";
import { ModelCallRecorder, checkPinnedModels, readGitProvenance, recordingInvestigator, recordingModelClient, type GitProvenance } from "../provenance";
import { observeFixture, type FixtureRunDependencies } from "../runner";
import { DEFAULT_RETRY_POLICY, observedFailureMessage, withTransientRetry, type RetryPolicy } from "../transient";
import type { CorpusIndex, FixtureCorpus } from "../types";
import { approveParsedDraft, deleteOne, indexUntilPublished, seedCorpus, settled, type EvalWorkspacePort, type IngestionPort } from "./commands";
import { evalWorkspace } from "./evalWorkspace";
import { defaultIngestionPort } from "./ingestionPort";

/** People interviewed at once. Each waits mostly on the model. */
const CONCURRENCY = 3;

/** Everything the run does inside its workspace. */
export interface InterviewWorkspace {
  ingestion: IngestionPort;
  loadCorpus(manifest: CorpusManifest, fixtures: RagEvalFixture[], projectRef: string): Promise<CorpusIndex>;
  saveNotes(notes: InterviewNotes): Promise<{ source: { id: string }; upload_state: string }>;
  /** Text of the source blocks the approved revision retains, in order. */
  retainedBlocks(sourceId: string, revisionId: string): Promise<string[]>;
  /** Fit check dependencies limited to these sources. */
  dependencies(corpus: FixtureCorpus, sourceIds: string[]): FixtureRunDependencies;
}

export function defaultInterviewWorkspace(workspaceId: string): InterviewWorkspace {
  const workspace = evalWorkspace(workspaceId);
  const investigatorModel = JD_FIT_INVESTIGATOR_ENABLED ? createInvestigatorModel(JD_FIT_MODEL) : null;
  return {
    ingestion: defaultIngestionPort(workspace),
    loadCorpus: (manifest, fixtures, projectRef) => preflightLiveCorpus({ manifest, fixtures, projectRef, port: defaultLiveReadPort(workspace) }),
    saveNotes: (notes) => saveInterviewNotesSource(notes, workspace),
    retainedBlocks: async (sourceId, revisionId) => (await getExperienceRevisionExport(sourceId, revisionId, workspace)).source_blocks.map((block) => block.text),
    dependencies: (_corpus, sourceIds) => ({
      client: getJdFitModelClient(),
      search: seededSourceSearch(sourceIds, workspace),
      readPassages: approvedExperiencePassageRead(workspace),
      readActiveContent: () => readActiveApprovedContent({ sourceIds, workspace: scopeOf(workspace) }),
      labelLookup: approvedRevisionLabelLookup(workspace),
      investigatorModel,
      model: JD_FIT_MODEL,
    }),
  };
}

/** Opens only workspaces it created. Every write of the run goes through `open`. */
export class RunWorkspaces implements EvalWorkspacePort {
  private readonly created = new Set<string>();

  constructor(
    private readonly port: EvalWorkspacePort,
    private readonly connect: (workspaceId: string) => InterviewWorkspace,
  ) {}

  async create() {
    const id = await this.port.create();
    this.created.add(id);
    return id;
  }

  open(workspaceId: string) {
    this.assertCreated(workspaceId);
    return this.connect(workspaceId);
  }

  async remove(workspaceId: string) {
    this.assertCreated(workspaceId);
    await this.port.remove(workspaceId);
  }

  private assertCreated(workspaceId: string) {
    if (!this.created.has(workspaceId)) {
      throw new RagEvalConfigurationError(`Refusing workspace ${workspaceId}: the interview evaluation writes only to a workspace it created in this run.`);
    }
  }
}

export interface InterviewEvaluationInput {
  env: RagEvalEnv;
  /** Every fixture. All are seeded, as for the Before run; only those with an interview are scored. */
  fixtures: RagEvalFixture[];
  store: ManifestStore;
  arms: LiveInterviewArm[];
  repeats: number;
  workspaces: () => EvalWorkspacePort;
  connect: (workspaceId: string) => InterviewWorkspace;
  /** The model that picks the synthetic person's cards. */
  client: () => JdFitModelClient;
  model?: string;
  before?: Record<string, LabelsByRequirement> | null;
  /** What the Before run extracted for each gap, for the interviewer. */
  requirements?: Record<string, Record<string, Partial<InterviewRequirement>>>;
  /** Leaves the held-out people out. They are still seeded, so the corpus stays the same. */
  tuning?: boolean;
  decisionRun?: boolean;
  git?: GitProvenance;
  retry?: RetryPolicy;
  clock?: () => number;
  log?: (line: string) => void;
  /** Called as each arm of each repeat finishes, so results survive a later failure. */
  onReport?: (report: InterviewReport, records: InterviewRawRecord[], repeat: number) => void;
}

const errorText = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

export async function runInterviewEvaluation(input: InterviewEvaluationInput): Promise<InterviewReport[]> {
  const projectRef = assertLiveProject(input.env);
  const model = input.model ?? JD_FIT_MODEL;
  for (const warning of checkPinnedModels([{ setting: "JD_FIT_MODEL", model }], input.decisionRun ?? false)) input.log?.(`Warning: ${warning}`);
  if (input.store.read()) {
    throw new RagEvalConfigurationError(`An earlier interview evaluation left its workspace behind (${input.store.location}). Run the command with --teardown first.`);
  }
  const clock = input.clock ?? Date.now;
  const retry = input.retry ?? DEFAULT_RETRY_POLICY;
  const workspaces = new RunWorkspaces(input.workspaces(), input.connect);
  const reports: InterviewReport[] = [];
  try {
    const { manifest } = await seedCorpus({
      env: input.env,
      fixtures: input.fixtures,
      store: input.store,
      clock,
      log: input.log,
      workspaces: () => workspaces,
      port: (workspaceId) => workspaces.open(workspaceId).ingestion,
    });
    const workspace = workspaces.open(manifest.workspace_id);
    const index = await workspace.loadCorpus(manifest, input.fixtures, projectRef);
    checkPinnedModels(liveRunModels(index, model), input.decisionRun ?? false);
    const people = index.fixtures.filter((corpus) => corpus.fixture.interview && !(input.tuning && corpus.fixture.interview.held_out));
    const seeded = index.fixtures.map((corpus) => corpus.source_id);
    // Every notes file gets its own minute, so no two share a heading and so a source.
    const firstMinute = Math.floor(clock() / 60_000) - people.length * input.arms.length * input.repeats;
    let notesCount = 0;

    for (let repeat = 1; repeat <= input.repeats; repeat += 1) {
      for (const arm of input.arms) {
        const startedAt = clock();
        const recorder = new ModelCallRecorder();
        const jobs = people.map((corpus) => ({ corpus, minute: new Date((firstMinute + notesCount++) * 60_000) }));
        const records = await pool(jobs, CONCURRENCY, async ({ corpus, minute }) => {
          const record: InterviewRawRecord = { fixture_id: corpus.fixture.fixture_id, interview: null, notes: null, source_ids: null, observation: null, error: null };
          try {
            const client = recordingModelClient(input.client(), recorder);
            const interviewee = createInterviewee({ client, model, retry });
            if (arm === "complete") record.interview = completeNotes(corpus.fixture);
            else if (arm === "form") record.interview = await runForm(corpus.fixture, interviewee);
            else {
              const { search, readActiveContent } = workspace.dependencies(corpus, seeded);
              record.interview = await runAgent({ fixture: corpus.fixture, interviewee, client, model, search: search!, readActiveContent: readActiveContent!, requirements: input.requirements?.[corpus.fixture.fixture_id] });
            }
            // An interview can end with nothing to save. The fit check then sees the files alone, as in the app.
            if (record.interview.sections.length > 0) record.notes = await saveApproveIndex(workspace, index, corpus, record.interview, minute, retry, input.log);
            const sourceIds = [...seeded, ...(record.notes ? [record.notes.source_id] : [])];
            record.source_ids = sourceIds;
            const supplied = workspace.dependencies(corpus, sourceIds);
            const dependencies = {
              ...supplied,
              client: recordingModelClient(supplied.client, recorder),
              investigatorModel: supplied.investigatorModel && recordingInvestigator(supplied.investigatorModel, supplied.model ?? model, recorder),
            };
            record.observation = (await withTransientRetry(() => observeFixture(corpus, dependencies), retry, (value) => observedFailureMessage(value.error))).value;
          } catch (error) {
            record.error = errorText(error);
          }
          input.log?.(`repeat ${repeat}, ${arm}, ${record.fixture_id}: ${record.error ?? record.observation?.error?.message ?? "done"}`);
          return record;
        });
        const report = buildInterviewReport({
          arm,
          runId: `interview-${arm}-${new Date(startedAt).toISOString().replace(/[-:.]/g, "")}`,
          startedAt,
          finishedAt: clock(),
          fixtures: people.map((corpus) => corpus.fixture),
          records,
          before: input.before ?? null,
          provenance: { git: input.git ?? readGitProvenance(), decision_run: input.decisionRun ?? false, models: recorder.snapshot() },
          configuration: { model, requirement_prompt: JD_FIT_REQUIREMENT_PROMPT_VERSION, report_prompt: JD_FIT_REPORT_PROMPT_VERSION, investigator: JD_FIT_INVESTIGATOR_ENABLED, ...(arm === "agent" ? { interviewer_prompt: GAP_INTERVIEW_PROMPT_VERSION } : {}) },
        });
        reports.push(report);
        input.onReport?.(report, records, repeat);
      }
    }
  } finally {
    try {
      const manifest = input.store.read();
      if (manifest) await removeInterviewWorkspace(input.store, workspaces.open(manifest.workspace_id).ingestion, workspaces, input.log);
    } catch (error) {
      input.log?.(`Teardown failed (${errorText(error)}). Run the command with --teardown.`);
    }
  }
  return reports;
}

/** Deletes every source of the workspace, notes included, then the workspace. Keeps the manifest if anything is left. */
export async function removeInterviewWorkspace(store: ManifestStore, port: IngestionPort, workspaces: EvalWorkspacePort, log?: (line: string) => void): Promise<boolean> {
  const manifest = store.read();
  if (!manifest) return true;
  let left = 0;
  for (const source of (await port.listSources()).sources) {
    const result = await deleteOne(port, source.id, null);
    if (!settled(result)) {
      left += 1;
      log?.(`${source.file_name}: ${result.status}${result.message ? ` (${result.message})` : ""}`);
    }
  }
  if (left > 0) {
    log?.(`${left} source(s) could not be deleted. Run the command with --teardown to retry.`);
    return false;
  }
  await workspaces.remove(manifest.workspace_id);
  store.remove();
  log?.(`Evaluation workspace ${manifest.workspace_id} removed.`);
  return true;
}

async function saveApproveIndex(
  workspace: InterviewWorkspace,
  index: CorpusIndex,
  corpus: FixtureCorpus,
  outcome: InterviewOutcome,
  startedAt: Date,
  retry: RetryPolicy,
  log?: (line: string) => void,
): Promise<NonNullable<InterviewRawRecord["notes"]>> {
  const sections = outcome.sections.map((section) => ({ context: section.experience === null ? null : approvedContext(index, corpus, section.experience), answers: section.answers }));
  const saved = await workspace.saveNotes({ startedAt, sections });
  if (saved.upload_state !== "uploaded") throw new Error(`The notes of ${corpus.fixture.fixture_id} already exist as source ${saved.source.id}.`);
  const port = workspace.ingestion;
  const extracted = await port.extract(saved.source.id);
  const parsed = (await withTransientRetry(() => port.parse(saved.source.id), retry)).value;
  const approved = await approveParsedDraft(port, saved.source.id, parsed, extracted.extraction.warnings, log);
  // Indexing continues where it stopped, so a call that met an overloaded provider can be repeated.
  await withTransientRetry(() => indexUntilPublished(port, saved.source.id, approved.revision_id, 20), retry);
  return {
    source_id: saved.source.id,
    revision_id: approved.revision_id,
    heading: interviewNotesHeading(startedAt),
    context_lines: sections.flatMap((section) => (section.context ? [interviewNotesContextLine(section.context)] : [])),
    retained: await workspace.retainedBlocks(saved.source.id, approved.revision_id),
    excluded_blocks: parsed.omitted_block_coverage.unreferencedBlocks,
  };
}

/** The approved experience the person would pick for these words, or the plain name when the parse titled it otherwise. */
function approvedContext(index: CorpusIndex, corpus: FixtureCorpus, name: string): InterviewNotesContext {
  const experiences = index.revisions.get(identityKey(corpus.active))!.export.revision.experiences;
  const match = experiences.find((experience) => experience.title.value?.toLowerCase().includes(name.toLowerCase()));
  return match ? { title: match.title.value!, role: match.role.value, organization: match.organization.value } : { name };
}

async function pool<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const at = next++;
        results[at] = await work(items[at]);
      }
    }),
  );
  return results;
}
