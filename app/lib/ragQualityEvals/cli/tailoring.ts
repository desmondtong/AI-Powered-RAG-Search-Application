/**
 * Tailoring command (`npm run eval:tailor`). Runs the resume tailor on synthetic fixtures held in memory. Calls only
 * the model: no Supabase, Storage or other write. Needs GEMINI_API_KEY.
 *
 * Flags: `--set first|realistic` (default realistic), `--repeat N`, `--decision` (refuses moving model aliases and uncommitted changes), `--label NAME`,
 * `--development` (leaves the held-out fixtures out), `--fixtures a,b`, `--no-write`.
 */
import { RAG_EVAL_RUNS_DIR } from "../artifacts";
import { renderRunSetMarkdown, summarizeRunSet } from "../runSets";
import { loadTailoringFixtures } from "../tailoring/fixtures";
import { REALISTIC_FIXTURE_VERSION, loadRealisticFixtures } from "../tailoring/realistic";
import { TAILORING_FIXTURE_VERSION } from "../tailoring/schema";
import { tailoringMetricTable, writeTailoringRuns } from "../tailoring/report";
import { checkTailoringModels, defaultTailoringDependencies, runTailoringEvaluation } from "../tailoring/runner";
import { flagValue, parseFlags } from "./output";

async function main() {
  const argv = process.argv.slice(2);
  const flags = parseFlags(argv);
  const repeats = Number(flagValue(argv, "repeat") ?? "1");
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) throw new Error("--repeat must be an integer from 1 to 10.");
  const dependencies = defaultTailoringDependencies();
  for (const warning of checkTailoringModels(dependencies.settings, flags.decision)) process.stderr.write(`Warning: ${warning}\n`);
  if (flags.decision && dependencies.git.dirty !== false) throw new Error("A decision run needs a clean commit.");
  const set = flagValue(argv, "set") ?? "realistic";
  if (set !== "first" && set !== "realistic") throw new Error("--set must be first or realistic.");
  const fixtures = (set === "first" ? loadTailoringFixtures() : loadRealisticFixtures()).filter((fixture) => (argv.includes("--development") ? !fixture.held_out : true) && (!flags.only || flags.only.includes(fixture.fixture_id)));
  if (fixtures.length === 0) throw new Error("No tailoring fixture matches.");

  const runs = [];
  for (let index = 0; index < repeats; index += 1) {
    runs.push(await runTailoringEvaluation(fixtures, dependencies, { decisionRun: flags.decision, fixtureVersion: set === "first" ? TAILORING_FIXTURE_VERSION : REALISTIC_FIXTURE_VERSION }));
    process.stderr.write(`Repeat ${index + 1}/${repeats}: ${runs[index].report.status}\n`);
  }
  process.stdout.write(renderRunSetMarkdown(summarizeRunSet(runs.map((run) => tailoringMetricTable(run.report)))));
  if (!flags.noWrite) process.stderr.write(`Run written to ${writeTailoringRuns(runs, { root: RAG_EVAL_RUNS_DIR, label: flags.label })}\n`);
  process.exitCode = runs.every((run) => run.report.status === "pass") ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
});
