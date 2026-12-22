/**
 * Live eval command (`npm run eval:rag:live`). Opt-in: refuses unless RAG_EVAL_LIVE=1 and RAG_EVAL_ALLOWED_PROJECT_REF
 * matches the project in NEXT_PUBLIC_SUPABASE_URL. Runs real JD-fit against the resident seeded corpus and only reads.
 *
 * Flags: `--repeat N` runs every fixture N times under one run identity; `--decision` refuses moving model aliases;
 * `--label NAME` names the run directory; `--ceiling` runs the whole-library ceiling (no search, no context budget);
 * `--fixtures a,b` scores only those fixtures, for tuning; a decision run refuses it;
 * `--json` and `--no-write` as before.
 */
import type { RawRun } from "../artifacts";
import { loadRagEvalFixtures } from "../fixtures";
import { assertLiveProject } from "../guards";
import { runLiveRagEval } from "../live";
import { fileManifestStore } from "../manifest";
import { renderRagEvalMarkdown, type RagEvalReport } from "../report";
import { ragEvalMetricTable, renderRunSetMarkdown, summarizeRunSet, writeRepeatedRunDirectory } from "../runSets";
import { flagValue, parseFlags, writeRunOutputs } from "./output";

async function main() {
  const argv = process.argv.slice(2);
  const flags = parseFlags(argv);
  const repeats = Number(flagValue(argv, "repeat") ?? "1");
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) {
    throw new Error("--repeat must be an integer from 1 to 10.");
  }
  const projectRef = assertLiveProject(process.env);
  const fixtures = loadRagEvalFixtures();
  const manifest = fileManifestStore().read();
  const runs: Array<{ report: RagEvalReport; raw: RawRun }> = [];
  for (let index = 0; index < repeats; index += 1) {
    let raw: RawRun | null = null;
    const report = await runLiveRagEval({
      fixtures,
      manifest,
      projectRef,
      decisionRun: flags.decision,
      ceiling: flags.ceiling,
      only: flags.only,
      warn: index === 0 ? (message) => process.stderr.write(`Warning: ${message}\n`) : undefined,
      onRaw: (value) => (raw = value),
    });
    if (!raw) throw new Error("The live run returned no raw outputs.");
    runs.push({ report, raw });
    if (repeats > 1) process.stderr.write(`Repeat ${index + 1}/${repeats}: ${report.status}\n`);
  }

  if (repeats === 1) {
    const [{ report, raw }] = runs;
    process.stdout.write(flags.json ? `${JSON.stringify(report, null, 2)}\n` : renderRagEvalMarkdown(report));
    if (!flags.noWrite) {
      const files = writeRunOutputs(report, raw, flags.label);
      process.stderr.write(`Report written to ${files.jsonPath} and ${files.markdownPath}; run directory ${files.runDirectory}\n`);
    }
    process.exitCode = report.status === "pass" ? 0 : 1;
    return;
  }

  const summary = summarizeRunSet(runs.map((run) => ragEvalMetricTable(run.report)));
  process.stdout.write(flags.json ? `${JSON.stringify(summary, null, 2)}\n` : renderRunSetMarkdown(summary));
  if (!flags.noWrite) {
    const directory = writeRepeatedRunDirectory({ runs, label: flags.label });
    process.stderr.write(`Run set written to ${directory}\n`);
  }
  process.exitCode = summary.status === "pass" ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
});
