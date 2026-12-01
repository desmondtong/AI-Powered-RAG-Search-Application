/**
 * Parse coverage command (`npm run eval:parse-coverage`). Parses the synthetic coverage fixtures (or, with
 * `--private <dir>`, the user's own DOCX files) in memory with the configured parse model and scores how many blocks
 * the draft accounts for. Calls only the model: no Supabase, Storage or other write. Needs GEMINI_API_KEY.
 *
 * Flags: `--repeat N`, `--decision` (refuses moving model aliases), `--label NAME`, `--private DIR`, `--json`,
 * `--no-write`. Private runs are written only under `.rag-eval/private/` and their summaries carry no block text.
 */
import {
  PARSE_COVERAGE_PRIVATE_DIR,
  PARSE_COVERAGE_RUNS_DIR,
  checkParseCoverageModels,
  defaultParseCoverageDependencies,
  parseCoverageMetricTable,
  privateCases,
  renderParseCoverageMarkdown,
  runParseCoverage,
  syntheticCases,
  writeParseCoverageRuns,
} from "../parseCoverage/runner";
import { renderRunSetMarkdown, summarizeRunSet } from "../runSets";
import { flagValue, parseFlags } from "./output";
import { join } from "node:path";

async function main() {
  const argv = process.argv.slice(2);
  const flags = parseFlags(argv);
  const repeats = Number(flagValue(argv, "repeat") ?? "1");
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) throw new Error("--repeat must be an integer from 1 to 10.");
  const privateDirectory = flagValue(argv, "private");
  const dependencies = defaultParseCoverageDependencies();
  for (const warning of checkParseCoverageModels(dependencies.configuration, flags.decision)) process.stderr.write(`Warning: ${warning}\n`);
  const cases = privateDirectory ? privateCases(privateDirectory) : syntheticCases();
  if (cases.length === 0) throw new Error(privateDirectory ? `No .docx files found in ${privateDirectory}.` : "No parse coverage fixtures are defined.");

  const runs = [];
  for (let index = 0; index < repeats; index += 1) {
    runs.push(await runParseCoverage(cases, dependencies, { private: Boolean(privateDirectory), decisionRun: flags.decision }));
    if (repeats > 1) process.stderr.write(`Repeat ${index + 1}/${repeats}: ${runs[index].report.status}\n`);
  }
  if (repeats === 1) {
    process.stdout.write(flags.json ? `${JSON.stringify(runs[0].report, null, 2)}\n` : renderParseCoverageMarkdown(runs[0].report));
  } else {
    const summary = summarizeRunSet(runs.map((run) => parseCoverageMetricTable(run.report)));
    process.stdout.write(flags.json ? `${JSON.stringify(summary, null, 2)}\n` : renderRunSetMarkdown(summary));
  }
  if (!flags.noWrite) {
    const root = privateDirectory ? join(PARSE_COVERAGE_PRIVATE_DIR, "runs") : PARSE_COVERAGE_RUNS_DIR;
    process.stderr.write(`Run written to ${writeParseCoverageRuns(runs, { root, label: flags.label })}\n`);
  }
  process.exitCode = runs.every((run) => run.report.status === "pass") ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
});
