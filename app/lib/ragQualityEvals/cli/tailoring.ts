/**
 * Tailoring command (`npm run eval:tailor`). Runs the resume tailor on synthetic fixtures held in memory. Calls only
 * the model: no Supabase, Storage or other write. Needs GEMINI_API_KEY.
 *
 * Flags: `--set first|realistic` (default realistic), `--repeat N`, `--decision` (refuses moving model aliases and uncommitted changes), `--label NAME`,
 * `--variant critic|self-review|critic-off` (default critic; the critic model is RESUME_TAILOR_CRITIC_MODEL), `--probes` (tests the
 * reviewer alone on the probes of the set, three times each, and shows texts of development probes only), `--development` (leaves the held-out fixtures out), `--fixtures a,b`, `--no-write`.
 * `--free` keeps to the free tier (`tailoring/pacer.ts`). It needs `--label`; when the calls of the day are used up it exits with 3,
 * and the same command goes on where it stopped.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAG_EVAL_RUNS_DIR } from "../artifacts";
import { renderRunSetMarkdown, summarizeRunSet } from "../runSets";
import { loadTailoringFixtures } from "../tailoring/fixtures";
import { measureProbes, renderProbeMeasures, runProbes } from "../tailoring/probeRun";
import { loadCriticProbes } from "../tailoring/probes";
import { loadRealisticProbes } from "../tailoring/realisticProbes";
import { REVIEW_VARIANTS, reviewerOf, type ReviewVariant } from "../tailoring/variants";
import { REALISTIC_FIXTURE_VERSION, loadRealisticFixtures } from "../tailoring/realistic";
import { TAILORING_FIXTURE_VERSION } from "../tailoring/schema";
import { tailoringMetricTable, writeTailoringRuns } from "../tailoring/report";
import { checkTailoringModels, defaultTailoringDependencies, frozenHashes, runTailoringEvaluation } from "../tailoring/runner";
import { DailyLimitError, Pacer } from "../tailoring/pacer";
import { PartialRun } from "../tailoring/partial";
import { flagValue, parseFlags } from "./output";

async function main() {
  const argv = process.argv.slice(2);
  const flags = parseFlags(argv);
  const repeats = Number(flagValue(argv, "repeat") ?? "1");
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) throw new Error("--repeat must be an integer from 1 to 10.");
  const variant = (flagValue(argv, "variant") ?? "critic") as ReviewVariant;
  if (!REVIEW_VARIANTS.includes(variant)) throw new Error(`--variant must be one of ${REVIEW_VARIANTS.join(", ")}.`);
  const standard = defaultTailoringDependencies();
  const pacer = argv.includes("--free") ? new Pacer(standard.client) : undefined;
  const dependencies = { ...standard, variant, pacer, client: pacer?.client ?? standard.client };
  for (const warning of checkTailoringModels(dependencies.settings, flags.decision)) process.stderr.write(`Warning: ${warning}\n`);
  if (flags.decision && dependencies.git.dirty !== false) throw new Error("A decision run needs a clean commit.");
  const set = flagValue(argv, "set") ?? "realistic";
  if (set !== "first" && set !== "realistic") throw new Error("--set must be first or realistic.");
  const fixtures = (set === "first" ? loadTailoringFixtures() : loadRealisticFixtures()).filter((fixture) => (argv.includes("--development") ? !fixture.held_out : true) && (!flags.only || flags.only.includes(fixture.fixture_id)));
  if (fixtures.length === 0) throw new Error("No tailoring fixture matches.");

  const partial = pacer ? new PartialRun(flags.label ?? "", { set, variant, repeats, probes: argv.includes("--probes"), decision: flags.decision, fixtures: fixtures.map((fixture) => fixture.fixture_id), hashes: frozenHashes(fixtures), settings: dependencies.settings, git: dependencies.git }) : null;
  if (argv.includes("--probes")) {
    const reviewer = reviewerOf(variant, dependencies.settings);
    if (!reviewer) throw new Error("The probes need a reviewer.");
    const probes = (set === "first" ? loadCriticProbes() : loadRealisticProbes()).filter((probe) => fixtures.some((fixture) => fixture.fixture_id === probe.fixture_id));
    const results = await runProbes(probes, fixtures, reviewer, dependencies.client, { pacer, saved: partial?.part("probe") });
    const groups = ([["development", false], ["held-out", true]] as const).map(([name, held]) => ({ name, results: results.filter(({ probe }) => probe.held_out === held) })).filter((group) => group.results.length > 0);
    const measures = Object.fromEntries(groups.map((group) => [group.name, measureProbes(group.results)]));
    process.stdout.write(`${set} set, ${reviewer.version}, ${reviewer.model}\n${groups.map((group) => `${renderProbeMeasures(group.name, measures[group.name])}\n`).join("")}`);
    for (const { probe, answers, objected } of groups[0].name === "development" ? groups[0].results : []) {
      if (objected === Boolean(probe.fault)) continue;
      process.stdout.write(`- ${probe.fault ? `MISSED ${probe.fault}` : "OBJECTED"} ${probe.probe_id} "${probe.text}"\n${answers.map((answer) => `    ${answer.error ?? (answer.verdict!.objections.map((item) => `${item.kind} "${item.words}": ${item.note}`).join(" | ") || "no objection")}\n`).join("")}`);
    }
    if (!flags.noWrite) {
      const directory = join(RAG_EVAL_RUNS_DIR, `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 13).replace("T", "-")}-tailoring-probes-${flags.label || variant}`);
      mkdirSync(join(directory, "raw"), { recursive: true });
      writeFileSync(join(directory, "probes.json"), `${JSON.stringify({ evaluation: "tailoring-probes", set, variant, reviewer: { version: reviewer.version, model: reviewer.model }, hashes: frozenHashes(fixtures), git: dependencies.git, measures, probes: results.map(({ probe, answers, objected }) => ({ probe_id: probe.probe_id, fault: probe.fault, held_out: probe.held_out, objected, answers: answers.map((answer) => answer.verdict?.objections.map((item) => item.kind) ?? "failed") })) }, null, 2)}\n`);
      writeFileSync(join(directory, "raw", "answers.json"), `${JSON.stringify(results, null, 2)}\n`);
      process.stderr.write(`Probes written to ${directory}\n`);
      partial?.remove();
    }
    process.exitCode = Object.values(measures).every((item) => item.meets_rule) ? 0 : 1;
    return;
  }

  const runs = [];
  for (let index = 0; index < repeats; index += 1) {
    runs.push(await runTailoringEvaluation(fixtures, dependencies, { decisionRun: flags.decision, fixtureVersion: set === "first" ? TAILORING_FIXTURE_VERSION : REALISTIC_FIXTURE_VERSION, saved: partial?.part(`repeat-${index + 1}`), startedAt: index === 0 ? partial?.started_at : undefined }));
    process.stderr.write(`Repeat ${index + 1}/${repeats}: ${runs[index].report.status}\n`);
  }
  process.stdout.write(renderRunSetMarkdown(summarizeRunSet(runs.map((run) => tailoringMetricTable(run.report)))));
  if (!flags.noWrite) {
    process.stderr.write(`Run written to ${writeTailoringRuns(runs, { root: RAG_EVAL_RUNS_DIR, label: flags.label })}\n`);
    partial?.remove();
  }
  process.exitCode = runs.every((run) => run.report.status === "pass") ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = error instanceof DailyLimitError ? 3 : 2;
});
