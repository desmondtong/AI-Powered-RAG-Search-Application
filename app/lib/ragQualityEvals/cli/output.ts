import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderRagEvalMarkdown, type RagEvalReport } from "../report";
import { writeRunDirectory, type RawRun } from "../artifacts";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";

/** Writes `<mode>-report.json` and `.md` into the ignored output directory and returns their paths. */
export function writeReportFiles(report: RagEvalReport, directory = RAG_EVAL_OUTPUT_DIR) {
  mkdirSync(directory, { recursive: true });
  const jsonPath = join(directory, `${report.mode}-report.json`);
  const markdownPath = join(directory, `${report.mode}-report.md`);
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(markdownPath, renderRagEvalMarkdown(report));
  return { jsonPath, markdownPath };
}

/** Writes the run directory (summary plus raw outputs) and the latest-report copies; returns every path. */
export function writeRunOutputs(report: RagEvalReport, raw: RawRun | null, label: string) {
  const latest = writeReportFiles(report);
  const runDirectory = raw ? writeRunDirectory({ report, raw, label }) : null;
  return { ...latest, runDirectory };
}

/** Value of `--name value` or `--name=value`, else null. */
export function flagValue(argv: string[], name: string): string | null {
  const index = argv.indexOf(`--${name}`);
  if (index >= 0 && argv[index + 1] && !argv[index + 1].startsWith("--")) return argv[index + 1];
  const inline = argv.find((arg) => arg.startsWith(`--${name}=`));
  return inline ? inline.slice(name.length + 3) : null;
}

export function parseFlags(argv: string[]) {
  return {
    json: argv.includes("--json"),
    noWrite: argv.includes("--no-write"),
    decision: argv.includes("--decision"),
    ceiling: argv.includes("--ceiling"),
    only: flagValue(argv, "fixtures")?.split(",").map((id) => id.trim()).filter(Boolean),
    label: flagValue(argv, "label") ?? (argv.includes("--decision") ? "decision" : "adhoc"),
  };
}
