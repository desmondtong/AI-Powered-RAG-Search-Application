/**
 * Deterministic eval command (`npm run eval:rag`). Imports only fixtures, the runner, and the report renderer: never
 * the corpus commands, the live mode, or any client factory. Needs no API keys or Supabase variables.
 */
import { loadRagEvalFixtures } from "../fixtures";
import { renderRagEvalMarkdown } from "../report";
import { runOfflineRagEval } from "../runner";
import { renderOfflineInterviews, runOfflineInterviews } from "../interview/offline";
import { renderOfflineTailoring, runOfflineTailoring } from "../tailoring/offline";
import type { RawRun } from "../artifacts";
import { parseFlags, writeRunOutputs } from "./output";

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  let raw: RawRun | null = null;
  const report = await runOfflineRagEval(loadRagEvalFixtures(), { onRaw: (value) => (raw = value), ceiling: flags.ceiling });
  const interviews = await runOfflineInterviews(loadRagEvalFixtures());
  const tailoring = await runOfflineTailoring();
  process.stdout.write(flags.json ? `${JSON.stringify(report, null, 2)}\n` : renderRagEvalMarkdown(report));
  // On stderr, so that --json stays one document.
  process.stderr.write(renderOfflineInterviews(interviews));
  process.stderr.write(renderOfflineTailoring(tailoring));
  if (!flags.noWrite) {
    const files = writeRunOutputs(report, raw, flags.label);
    process.stderr.write(`Report written to ${files.jsonPath} and ${files.markdownPath}; run directory ${files.runDirectory}\n`);
  }
  process.exitCode = report.status === "pass" && interviews.status === "pass" && tailoring.status === "pass" ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
});
