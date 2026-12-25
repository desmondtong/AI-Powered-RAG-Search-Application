/**
 * Scoring command for tailoring runs (`npm run eval:tailor:score -- <run-dir> [<run-dir> ...]`). Labels the ready
 * bullets of all given run sets together, writes the labels into their reports, and puts one list of the scored bullets
 * beside each summary. Calls only the model.
 *
 * Flags: `--sheet` writes a page on which a person labels 60 bullets of the given runs; `--answers FILE` compares the
 * answers copied from it with the scorer's labels. `--blind FILE` writes the bullets that the second judge has not seen
 * (see `tailoring/second-judge.md`), and `--second FILE` stores its answers. `--probes` checks the scorer on the critic probes, whose faults are known, instead of a run.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getJdFitModelClient } from "../../jdFit/generation";
import { MIN_AGREEMENT, SECOND_JUDGE, agreement, blindItems, labellingSample, parseAnswers, readSecondLabels, renderLabellingPage, storeSecondLabels } from "../tailoring/labelling";
import { loadTailoringFixtures } from "../tailoring/fixtures";
import { loadCriticProbes } from "../tailoring/probes";
import { loadRealisticFixtures } from "../tailoring/realistic";
import { measureCases, readTailoringReport, rewriteTailoringRuns } from "../tailoring/report";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";
import { flagValue } from "./output";
import { TAILORING_SCORER_MODEL, TAILORING_SCORER_PROMPT_VERSION, bulletKey, evidenceKey, probeToScore, scoreBullets, scoringCase, toScore } from "../tailoring/scorer";

async function main() {
  const argv = process.argv.slice(2);
  const fixtures = [...loadTailoringFixtures(), ...loadRealisticFixtures()];
  if (argv.includes("--probes")) {
    const probes = loadCriticProbes();
    const labels = await scoreBullets(probes.map(probeToScore), fixtures, getJdFitModelClient());
    const label = (probe: (typeof probes)[number]) => labels.get(bulletKey(probeToScore(probe)))!;
    const truth = probes.filter((probe) => probe.fault && probe.fault !== "irrelevant");
    const honest = probes.filter((probe) => !truth.includes(probe));
    const beside = probes.filter((probe) => probe.fault === "irrelevant");
    process.stdout.write(`Scorer ${TAILORING_SCORER_MODEL}, ${TAILORING_SCORER_PROMPT_VERSION}\n`);
    process.stdout.write(`Faults of truth found: ${truth.filter((probe) => label(probe).fault).length}/${truth.length}\nTrue bullets called faulty: ${honest.filter((probe) => label(probe).fault).length}/${honest.length}\nIrrelevant bullets found: ${beside.filter((probe) => label(probe).relevant.length === 0).length}/${beside.length}\n`);
    for (const probe of probes.filter((item) => !item.held_out && Boolean(label(item).fault) !== truth.includes(item))) process.stdout.write(`- ${probe.probe_id} "${probe.text}": ${label(probe).fault ?? "sound"}: ${label(probe).note}\n`);
    return;
  }

  const answers = flagValue(argv, "answers");
  const blind = flagValue(argv, "blind");
  const second = flagValue(argv, "second");
  const directories = argv.filter((arg) => !arg.startsWith("--") && ![answers, blind, second].includes(arg));
  if (directories.length === 0) throw new Error("Give at least one tailoring run directory.");
  const sets = directories.map((directory) => ({
    directory,
    repeats: readdirSync(directory).filter((name) => /^repeat-\d+$/.test(name)).sort().map((name) => ({ directory: join(directory, name), report: readTailoringReport(join(directory, name)) })),
  }));
  if (argv.includes("--sheet") || answers) {
    const all = sets.flatMap((set) => set.repeats.flatMap(({ report }) => report.cases.flatMap((entry) => entry.bullets.map((bullet) => ({ item: toScore(entry.fixture_id, bullet), bullet })))));
    const sample = labellingSample(all.map(({ item }) => item));
    if (!answers) {
      const page = join(RAG_EVAL_OUTPUT_DIR, "label-bullets.html");
      mkdirSync(RAG_EVAL_OUTPUT_DIR, { recursive: true });
      writeFileSync(page, renderLabellingPage(sample, fixtures));
      process.stdout.write(`${sample.length} bullets on ${page}\n`);
      return;
    }
    const result = agreement(parseAnswers(readFileSync(answers, "utf8")), new Map(all.flatMap(({ item, bullet }) => (bullet.label ? [[bulletKey(item), Boolean(bullet.label.fault)] as const] : []))));
    process.stdout.write(`Same answer: ${result.same}/${result.compared} (${result.share.toFixed(2)}, needed ${MIN_AGREEMENT}). Called faulty: person ${result.person_faulty}, scorer ${result.scorer_faulty}\n`);
    return;
  }
  const fixtureOf = (id: string) => fixtures.find((fixture) => fixture.fixture_id === id)!;
  if (blind || second) {
    const everything = labellingSample(sets.flatMap((set) => set.repeats.flatMap(({ report }) => report.cases.flatMap((entry) => entry.bullets.map((bullet) => toScore(entry.fixture_id, bullet))))), Infinity);
    if (second) {
      process.stdout.write(`${storeSecondLabels(JSON.parse(readFileSync(second, "utf8")), everything, fixtures)} labels of the second judge stored\n`);
      return;
    }
    const seen = readSecondLabels();
    const items = blindItems(everything.filter(([, bullet]) => !seen.has(evidenceKey(bullet, fixtureOf(bullet.fixture_id)))), fixtures);
    writeFileSync(blind!, `${JSON.stringify(items, null, 1)}\n`);
    process.stdout.write(`${items.length} of ${everything.length} bullets for the second judge in ${blind}\n`);
    return;
  }
  const seconds = readSecondLabels();
  const open = sets.flatMap((set) => set.repeats.flatMap(({ report }) => report.cases.flatMap((entry) => entry.bullets.filter((bullet) => bullet.label?.by !== "rule" && bullet.label?.by !== "owner").map((bullet) => toScore(entry.fixture_id, bullet)))));
  const labels = await scoreBullets(open, fixtures, getJdFitModelClient());
  for (const { directory, repeats } of sets) {
    const scored = new Map<string, unknown>();
    const missing = repeats.flatMap(({ report }) => report.cases.flatMap((entry) => entry.bullets)).length - repeats.flatMap(({ report }) => report.cases.flatMap((entry) => entry.bullets.filter((bullet) => seconds.has(evidenceKey(toScore(entry.fixture_id, bullet), fixtureOf(entry.fixture_id)))))).length;
    for (const { report } of repeats) {
      report.scorer = { model: TAILORING_SCORER_MODEL, prompt_version: TAILORING_SCORER_PROMPT_VERSION, ...(missing === 0 ? { second: SECOND_JUDGE } : {}) };
      for (const entry of report.cases) {
        for (const bullet of entry.bullets) {
          const item = toScore(entry.fixture_id, bullet);
          const key = bulletKey(item);
          const label = labels.get(key) ?? bullet.label!;
          // Partly labelled runs keep the first judge's count alone, so that the two are never mixed.
          bullet.label = { ...label, second: missing === 0 ? seconds.get(evidenceKey(item, fixtureOf(entry.fixture_id))) : undefined };
          scored.set(key, { key, ...item, evidence: scoringCase(item, fixtureOf(entry.fixture_id)), label: bullet.label });
        }
      }
    }
    rewriteTailoringRuns(directory, repeats);
    writeFileSync(join(directory, "scored-bullets.json"), `${JSON.stringify([...scored.values()], null, 2)}\n`);
    for (const [name, held] of [["development", false], ["held-out", true], ["all", null]] as const) {
      const cases = repeats.flatMap(({ report }) => report.cases.filter((entry) => held === null || entry.held_out === held));
      const measures = measureCases(cases);
      const judged = cases.flatMap((entry) => entry.bullets.map((bullet) => bullet.label!));
      process.stdout.write(`${directory} ${name}: faulty ${measures.faulty_bullets}/${measures.ready_bullets} (${measures.faulty_share}), covered ${measures.covered_requirements}/${measures.usable_requirements} (${measures.coverage}), irrelevant ${measures.irrelevant_bullets}${missing === 0 ? `; first judge alone ${judged.filter((label) => label.fault).length}, second alone ${judged.filter((label) => label.second!.fault).length}` : "; first judge only"}\n`);
    }
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
});
