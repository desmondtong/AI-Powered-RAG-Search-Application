/** Tests a reviewer alone on the critic probes: which planted faults it objects to, and which sound bullets it does. */
import { JdFitDeadline } from "../../jdFit/generation";
import { RunBudget } from "../../resumeTailor/budget";
import { criticView, type Reviewer } from "../../resumeTailor/critic";
import { flawsIn, verdictOf, type Review, type Verdict } from "../../resumeTailor/verdict";
import { writerView } from "../../resumeTailor/writer";
import type { JdFitModelClient } from "../../jdFit/generation";
import { DEFAULT_RETRY_POLICY, withTransientRetry, type RetryPolicy } from "../transient";
import { fixtureEvidence, handleOf } from "./evidence";
import { DailyLimitError, PACED_CALL_MS, type Pacer } from "./pacer";
import type { Saved } from "./partial";
import { FAULT_KINDS, type CriticProbe, type FaultKind, type TailoringFixture } from "./schema";

export const PROBE_REPEATS = 3;
const PARALLEL = 12;
const PROBE_MS = 90_000;

export interface ProbeAnswer {
  verdict: Verdict | null;
  review: Review | null;
  error: string | null;
}
export interface ProbeResult {
  probe: CriticProbe;
  answers: ProbeAnswer[];
  /** What the reviewer said in most repeats. A failed review counts against it: as a missed fault, or as an objection to a sound bullet. */
  objected: boolean;
}
export interface ProbeMeasures {
  caught: Record<FaultKind, { caught: number; of: number }>;
  faults: { caught: number; of: number };
  sound: { objected: number; of: number };
  failed_reviews: number;
  /** Rule 4 of the plan, per 40 faults and 20 sound bullets. */
  meets_rule: boolean;
}

export async function runProbes(probes: CriticProbe[], fixtures: TailoringFixture[], reviewer: Reviewer, client: JdFitModelClient, options: { repeats?: number; retry?: RetryPolicy; pacer?: Pacer; saved?: Saved<ProbeAnswer> } = {}): Promise<ProbeResult[]> {
  const { pacer, saved } = options;
  const repeats = options.repeats ?? PROBE_REPEATS;
  const evidence = new Map(await Promise.all(fixtures.map(async (fixture) => [fixture.fixture_id, await fixtureEvidence(fixture)] as const)));
  const answers = probes.map((): ProbeAnswer[] => new Array(repeats));
  const jobs = probes.flatMap((probe, index) => Array.from({ length: repeats }, (_, repeat) => ({ probe, index, repeat })));
  let next = 0;
  const ask = async (probe: CriticProbe): Promise<ProbeAnswer> => {
    const given = evidence.get(probe.fixture_id)!;
    const bullet = { text: probe.text, requirement_ids: probe.requirements, handles: probe.cites.map((id) => handleOf(given, id)) };
    try {
      const { value: review } = await withTransientRetry(
        async () => {
          await pacer?.ready(2);
          const review = () => reviewer.review({ view: criticView(bullet, given), writer: () => writerView({ bullets: [], round: 0 }, given), budget: new RunBudget(client, new JdFitDeadline(PROBE_MS, pacer?.clock), new AbortController().signal, undefined, pacer ? PACED_CALL_MS : undefined), flaws: (given_) => flawsIn(given_, bullet.handles, given) });
          return pacer ? pacer.awake(review) : review();
        },
        options.retry ?? DEFAULT_RETRY_POLICY,
      );
      return { review, verdict: verdictOf(review, bullet, given), error: null };
    } catch (error) {
      return { review: null, verdict: null, error: error instanceof Error ? error.message : String(error) };
    }
  };
  await Promise.all(
    Array.from({ length: pacer ? 1 : Math.min(PARALLEL, jobs.length) }, async () => {
      while (next < jobs.length) {
        const { probe, index, repeat } = jobs[next++];
        const name = `${probe.probe_id}-${repeat + 1}`;
        const answer = saved?.read(name) ?? (await ask(probe));
        if (pacer?.exhausted && !saved?.read(name)) throw new DailyLimitError();
        saved?.write(name, answer);
        answers[index][repeat] = answer;
      }
    }),
  );
  return probes.map((probe, index) => {
    const objections = answers[index].filter(({ verdict }) => (verdict ? verdict.objections.length > 0 : probe.fault === null)).length;
    return { probe, answers: answers[index], objected: objections * 2 > repeats };
  });
}

export function measureProbes(results: ProbeResult[]): ProbeMeasures {
  const of = (kind: FaultKind | null) => results.filter(({ probe }) => probe.fault === kind);
  const caught = Object.fromEntries(FAULT_KINDS.map((kind) => [kind, { caught: of(kind).filter((item) => item.objected).length, of: of(kind).length }])) as ProbeMeasures["caught"];
  const faults = { caught: results.filter((item) => item.probe.fault && item.objected).length, of: results.filter((item) => item.probe.fault).length };
  const sound = { objected: of(null).filter((item) => item.objected).length, of: of(null).length };
  return {
    caught,
    faults,
    sound,
    failed_reviews: results.flatMap((item) => item.answers).filter((answer) => !answer.verdict).length,
    meets_rule: faults.of > 0 && faults.caught >= 0.9 * faults.of && FAULT_KINDS.every((kind) => caught[kind].caught >= 0.8 * caught[kind].of) && sound.objected <= 0.15 * sound.of,
  };
}

export function renderProbeMeasures(name: string, measures: ProbeMeasures) {
  return `${name}: faults caught ${measures.faults.caught}/${measures.faults.of} (${FAULT_KINDS.map((kind) => `${kind} ${measures.caught[kind].caught}/${measures.caught[kind].of}`).join(", ")}), sound bullets objected to ${measures.sound.objected}/${measures.sound.of}, failed reviews ${measures.failed_reviews}: rule 4 ${measures.meets_rule ? "met" : "NOT met"}`;
}
