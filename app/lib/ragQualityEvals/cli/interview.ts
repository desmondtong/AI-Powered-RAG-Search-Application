/**
 * Interview evaluation (`npm run eval:interview`). The one evaluation that writes: it creates its own evaluation
 * workspace, seeds the fixtures there, saves and indexes interview notes, runs the fit check and removes everything.
 * Refuses unless RAG_EVAL_LIVE=1 and RAG_EVAL_ALLOWED_PROJECT_REF matches the project in NEXT_PUBLIC_SUPABASE_URL.
 *
 * Flags: `--before DIR` (required) is the live JD-fit run holding the same people before any interview;
 * `--arms form,agent,complete`; `--tuning` leaves the held-out people out; `--repeat N`; `--decision` refuses moving model aliases; `--label NAME`;
 * `--teardown` only removes what an interrupted run left behind.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getJdFitModelClient } from "../../jdFit/generation";
import { RAG_EVAL_RUNS_DIR, runDirectoryName } from "../artifacts";
import { defaultEvalWorkspacePort } from "../corpus/evalWorkspace";
import { defaultInterviewWorkspace, removeInterviewWorkspace, runInterviewEvaluation } from "../corpus/interviewRun";
import { loadRagEvalFixtures } from "../fixtures";
import { assertLiveProject } from "../guards";
import { INTERVIEW_ARMS, type InterviewArm, type LiveInterviewArm } from "../interview/arms";
import { beforeLabels, beforeRequirements, interviewMetricTable, readBeforeRuns, renderArmsMarkdown, writeInterviewRun, type InterviewReport } from "../interview/report";
import { fileManifestStore } from "../manifest";
import { renderRunSetMarkdown, summarizeRunSet, type RunSetSummary } from "../runSets";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";
import { flagValue, parseFlags } from "./output";

async function main() {
  const argv = process.argv.slice(2);
  const flags = parseFlags(argv);
  const log = (line: string) => void process.stderr.write(`${line}\n`);
  const store = fileManifestStore(join(RAG_EVAL_OUTPUT_DIR, "interview-manifest.json"));
  if (argv.includes("--teardown")) {
    const projectRef = assertLiveProject(process.env);
    const manifest = store.read();
    if (!manifest) return log("Nothing to tear down.");
    if (manifest.project_ref !== projectRef) throw new Error(`The leftover workspace belongs to project ${manifest.project_ref}, not ${projectRef}.`);
    const removed = await removeInterviewWorkspace(store, defaultInterviewWorkspace(manifest.workspace_id).ingestion, defaultEvalWorkspacePort(), log);
    process.exitCode = removed ? 0 : 1;
    return;
  }

  const repeats = Number(flagValue(argv, "repeat") ?? "1");
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) throw new Error("--repeat must be an integer from 1 to 10.");
  const live = INTERVIEW_ARMS.filter((arm): arm is LiveInterviewArm => arm !== "before");
  const arms = (flagValue(argv, "arms") ?? live.join(",")).split(",").map((arm) => arm.trim()) as LiveInterviewArm[];
  if (arms.length === 0 || arms.some((arm) => !live.includes(arm))) throw new Error(`--arms takes ${live.join(", ")}.`);
  const beforeDirectory = flagValue(argv, "before");
  if (!beforeDirectory) throw new Error("--before DIR is required: the live JD-fit run of the same people before any interview.");

  const fixtures = loadRagEvalFixtures();
  const tuning = argv.includes("--tuning");
  if (tuning && flags.decision) throw new Error("--tuning leaves people out, so it cannot be a decision run.");
  const people = fixtures.filter((fixture) => fixture.interview && !(tuning && fixture.interview.held_out));
  const before = readBeforeRuns(beforeDirectory, people);
  const root = join(RAG_EVAL_RUNS_DIR, runDirectoryName({ started_at: new Date().toISOString(), mode: "live" }, flags.label, "interview"));
  const reports: Record<InterviewArm, InterviewReport[]> = { before, form: [], agent: [], complete: [] };
  before.forEach((report, index) => writeInterviewRun(join(root, "before", `repeat-${index + 1}`), report, []));

  await runInterviewEvaluation({
    env: process.env,
    fixtures,
    store,
    arms,
    repeats,
    workspaces: () => defaultEvalWorkspacePort(),
    connect: defaultInterviewWorkspace,
    client: getJdFitModelClient,
    before: beforeLabels(before, people),
    requirements: beforeRequirements(beforeDirectory, people),
    tuning,
    decisionRun: flags.decision,
    log,
    onReport: (report, records, repeat) => {
      reports[report.arm].push(report);
      writeInterviewRun(join(root, report.arm, `repeat-${repeat}`), report, records);
    },
  });

  const summaries: Partial<Record<InterviewArm, RunSetSummary>> = {};
  for (const arm of INTERVIEW_ARMS) {
    if (reports[arm].length === 0) continue;
    const summary = summarizeRunSet(reports[arm].map(interviewMetricTable));
    summaries[arm] = summary;
    mkdirSync(join(root, arm), { recursive: true });
    writeFileSync(join(root, arm, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
    writeFileSync(join(root, arm, "summary.md"), renderRunSetMarkdown(summary));
  }
  const overview = renderArmsMarkdown(summaries);
  writeFileSync(join(root, "arms.md"), overview);
  process.stdout.write(overview);
  log(`Run written to ${root}`);
  process.exitCode = Object.values(summaries).every((summary) => summary.status === "pass") ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
});
