/**
 * Comparison command (`npm run eval:compare -- <baseline-run> <candidate-run> [--out DIR] [--json]`). Reads two
 * retained run directories (single runs or repeated run sets) of the same evaluation and reports, per metric and
 * fixture, both ranges and the direction of change, flagging every regression. Reads files only.
 */
import { basename, join } from "node:path";
import { compareRunSets, readComparableRunSet, renderComparisonMarkdown, writeComparison } from "../compare";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";
import { flagValue } from "./output";

function main() {
  const argv = process.argv.slice(2);
  const positional = argv.filter((arg, index) => !arg.startsWith("--") && argv[index - 1] !== "--out");
  if (positional.length !== 2) {
    throw new Error("Usage: npm run eval:compare -- <baseline-run-dir> <candidate-run-dir> [--out DIR] [--json]");
  }
  const [baselineDirectory, candidateDirectory] = positional;
  const comparison = compareRunSets(readComparableRunSet(baselineDirectory), readComparableRunSet(candidateDirectory));
  process.stdout.write(argv.includes("--json") ? `${JSON.stringify(comparison, null, 2)}\n` : renderComparisonMarkdown(comparison));
  const out = flagValue(argv, "out") ?? join(RAG_EVAL_OUTPUT_DIR, "comparisons", `${basename(baselineDirectory)}__vs__${basename(candidateDirectory)}`);
  process.stderr.write(`Comparison written to ${writeComparison(comparison, out)}\n`);
  process.exitCode = comparison.status === "not-comparable" ? 2 : comparison.regressions.length > 0 ? 1 : 0;
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
}
