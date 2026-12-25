/**
 * Scoring command for tailoring runs (`npm run eval:tailor:score -- <run-dir> [<run-dir> ...]`). Puts the labels of the
 * two judges into the reports of all given run sets, and one list of the scored bullets beside each summary. Calls no model:
 * the judges are separate Claude agents, asked by hand (`tailoring/first-judge.md`, `tailoring/second-judge.md`).
 *
 * `--judge first|second --blind FILE` writes the bullets that judge has not seen, and `--judge ... --store FILE` keeps its
 * answers. `--probes` takes the development probes of both sets, whose faults are known, in place of runs, and shows
 * how a judge does on them. `--sheet` writes a page on which a person labels 60 bullets of the given runs; `--answers FILE`
 * compares the answers copied from it with the first judge's.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bulletKey, evidenceKey, probeToScore, scoringCase, toScore, type BulletToScore } from "../tailoring/bullets";
import { loadTailoringFixtures } from "../tailoring/fixtures";
import { JUDGES, MIN_AGREEMENT, agreement, blindItems, judgeName, labellingSample, parseAnswers, readLabels, renderLabellingPage, storeLabels, type Judge } from "../tailoring/labelling";
import { loadCriticProbes } from "../tailoring/probes";
import { loadRealisticFixtures } from "../tailoring/realistic";
import { loadRealisticProbes } from "../tailoring/realisticProbes";
import { measureCases, readTailoringReport, rewriteTailoringRuns, type BulletLabel } from "../tailoring/report";
import { RAG_EVAL_OUTPUT_DIR } from "../versions";
import { flagValue } from "./output";

function main() {
  const argv = process.argv.slice(2);
  const fixtures = [...loadTailoringFixtures(), ...loadRealisticFixtures()];
  const evidenceOf = (bullet: BulletToScore) => evidenceKey(bullet, fixtures.find((fixture) => fixture.fixture_id === bullet.fixture_id)!);
  const [judge, blind, store, answers] = ["judge", "blind", "store", "answers"].map((name) => flagValue(argv, name));
  if (judge && judge !== "first" && judge !== "second") throw new Error("--judge must be first or second.");
  const onProbes = argv.includes("--probes");
  const directories = argv.filter((arg) => !arg.startsWith("--") && ![judge, blind, store, answers].includes(arg));
  if (directories.length === 0 && !onProbes) throw new Error("Give at least one tailoring run directory.");
  const sets = directories.map((directory) => ({
    directory,
    repeats: readdirSync(directory).filter((name) => /^repeat-\d+$/.test(name)).sort().map((name) => ({ directory: join(directory, name), report: readTailoringReport(join(directory, name)) })),
  }));
  const probes = onProbes ? [...loadCriticProbes(), ...loadRealisticProbes()].filter((probe) => !probe.held_out) : [];
  const everything = [...probes.map(probeToScore), ...sets.flatMap((set) => set.repeats.flatMap(({ report }) => report.cases.flatMap((entry) => entry.bullets.map((bullet) => toScore(entry.fixture_id, bullet)))))];

  if (blind || store) {
    if (!judge) throw new Error("Say which judge with --judge first or --judge second.");
    const all = labellingSample(everything, Infinity);
    if (store) {
      process.stdout.write(`${storeLabels(judge as Judge, JSON.parse(readFileSync(store, "utf8")), all, fixtures)} labels of the ${judge} judge stored\n`);
      return;
    }
    const seen = readLabels(judge as Judge);
    const items = blindItems(all.filter(([, bullet]) => !seen.has(evidenceOf(bullet))), fixtures, judge as Judge);
    writeFileSync(blind!, `${JSON.stringify(items, null, 1)}\n`);
    process.stdout.write(`${items.length} of ${all.length} bullets for the ${judge} judge in ${blind}\n`);
    return;
  }
  if (onProbes) {
    for (const name of ["first", "second"] as const) {
      const labels = readLabels(name);
      const read = probes.flatMap((probe) => {
        const label = labels.get(evidenceOf(probeToScore(probe)));
        return label ? [{ probe, label }] : [];
      });
      const [untrue, honest, beside] = [read.filter(({ probe }) => probe.fault && probe.fault !== "irrelevant"), read.filter(({ probe }) => !probe.fault || probe.fault === "irrelevant"), read.filter(({ probe }) => probe.fault === "irrelevant")];
      process.stdout.write(`${judgeName(name)}, ${read.length} of ${probes.length} development probes read: faults of truth found ${untrue.filter(({ label }) => label.fault).length}/${untrue.length}, true bullets called faulty ${honest.filter(({ label }) => label.fault).length}/${honest.length}${name === "first" ? `, irrelevant ones found ${beside.filter(({ label }) => label.relevant!.length === 0).length}/${beside.length}` : ""}\n`);
    }
    return;
  }

  if (argv.includes("--sheet") || answers) {
    const sample = labellingSample(everything);
    if (!answers) {
      const page = join(RAG_EVAL_OUTPUT_DIR, "label-bullets.html");
      mkdirSync(RAG_EVAL_OUTPUT_DIR, { recursive: true });
      writeFileSync(page, renderLabellingPage(sample, fixtures));
      process.stdout.write(`${sample.length} bullets on ${page}\n`);
      return;
    }
    const labels = readLabels("first");
    const result = agreement(parseAnswers(readFileSync(answers, "utf8")), new Map(everything.flatMap((bullet) => (labels.has(evidenceOf(bullet)) ? [[bulletKey(bullet), Boolean(labels.get(evidenceOf(bullet))!.fault)] as const] : []))));
    process.stdout.write(`Same answer: ${result.same}/${result.compared} (${result.share.toFixed(2)}, needed ${MIN_AGREEMENT}). Called faulty: person ${result.person_faulty}, first judge ${result.scorer_faulty}\n`);
    return;
  }

  const [first, second] = [readLabels("first"), readLabels("second")];
  const unread = (labels: Map<string, unknown>) => new Set(everything.map(evidenceOf).filter((key) => !labels.has(key))).size;
  if (unread(first) + unread(second) > 0) throw new Error(`Not every bullet has both labels: the first judge has ${unread(first)} left, the second ${unread(second)}. Write them out with --judge ... --blind FILE.`);
  for (const { directory, repeats } of sets) {
    const scored = new Map<string, unknown>();
    for (const { report } of repeats) {
      report.scorer = { model: JUDGES.first.model, prompt_version: JUDGES.first.version, second: judgeName("second") };
      for (const entry of report.cases) {
        for (const bullet of entry.bullets) {
          const item = toScore(entry.fixture_id, bullet);
          const key = bulletKey(item);
          const { fault, words, note, relevant } = first.get(evidenceOf(item))!;
          // A fixture rule or a person decides before the first judge.
          const label: BulletLabel = bullet.label?.by === "rule" || bullet.label?.by === "owner" ? bullet.label : { fault, words, note, relevant: relevant!, by: "scorer" };
          bullet.label = { ...label, second: second.get(evidenceOf(item)) };
          scored.set(key, { key, ...item, evidence: scoringCase(item, fixtures.find((fixture) => fixture.fixture_id === entry.fixture_id)!), label: bullet.label });
        }
      }
    }
    rewriteTailoringRuns(directory, repeats);
    writeFileSync(join(directory, "scored-bullets.json"), `${JSON.stringify([...scored.values()], null, 2)}\n`);
    for (const [name, held] of [["development", false], ["held-out", true], ["all", null]] as const) {
      const cases = repeats.flatMap(({ report }) => report.cases.filter((entry) => held === null || entry.held_out === held));
      const measures = measureCases(cases);
      const judged = cases.flatMap((entry) => entry.bullets.map((bullet) => bullet.label!));
      process.stdout.write(`${directory} ${name}: faulty ${measures.faulty_bullets}/${measures.ready_bullets} (${measures.faulty_share}), covered ${measures.covered_requirements}/${measures.usable_requirements} (${measures.coverage}), irrelevant ${measures.irrelevant_bullets}; first judge alone ${judged.filter((label) => label.fault).length}, second alone ${judged.filter((label) => label.second!.fault).length}\n`);
    }
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`);
  process.exitCode = 2;
}
