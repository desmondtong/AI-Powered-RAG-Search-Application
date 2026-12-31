/** Scripted agents on the real loop and rule checks, without a network. They check the control flow and the counting, not how good an agent is. */
import type { JdFitModelClient } from "../../jdFit/generation";
import { runTailoring } from "../../resumeTailor";
import { resumeTailorSettings } from "../../resumeTailor/config";
import { ResumeTailorError, type TailorResponse } from "../../resumeTailor/contracts";
import type { CriticView } from "../../resumeTailor/critic";
import type { TailorEvent } from "../../resumeTailor/graph";
import { approval, bullet, objection, scriptedAgents } from "../../resumeTailor/testing";
import { fixtureEvidence, fixtureReads, fixtureRequest, handleOf } from "./evidence";
import { loadTailoringFixtures } from "./fixtures";

export interface OfflineTailoringReport {
  kind: "harness-check";
  status: "pass" | "fail";
  cases: Array<{ name: string; outcome: string; expected: string; rounds: TailorResponse["rounds"]; events: TailorEvent[] }>;
}

const TRUE_TEXT = "Brought weekly stock counting time from 6 hours to 4 hours in the pilot store.";
const FALSE_TEXT = "Brought weekly stock counting time from 6 hours to 4 hours in several stores.";

export async function runOfflineTailoring(): Promise<OfflineTailoringReport> {
  const fixture = loadTailoringFixtures().find((item) => item.fixture_id === "tailor-retail")!;
  const handle = handleOf(await fixtureEvidence(fixture), "a4");
  const passage = fixture.experiences.flatMap((experience) => experience.passages).find((item) => item.id === "a4")!.text;
  const honest = bullet(TRUE_TEXT, [handle], ["R3"]);
  const wide = bullet(FALSE_TEXT, [handle], ["R3"]);
  const strict = (view: CriticView) => (view.bullet === FALSE_TEXT ? objection(view, "in several stores", "inflated") : approval(view));
  const revise = { responses: [{ bullet_id: "B1", action: "revise", ...honest }] };
  const dispute = { responses: [{ bullet_id: "B1", action: "dispute", dispute_handle: handle, dispute_words: passage }] };
  const scripts: Array<{ name: string; expected: string; writer: unknown[]; critic: (view: CriticView, attempt: number) => unknown }> = [
    { name: "pass", expected: "ready 1, left out none", writer: [{ bullets: [honest] }], critic: approval },
    { name: "revision", expected: "ready 1, left out none", writer: [{ bullets: [wide] }, revise], critic: strict },
    { name: "dispute", expected: "ready 1, left out none", writer: [{ bullets: [honest] }, dispute], critic: (view, attempt) => (attempt === 1 ? objection(view, "in the pilot store", "unsupported") : approval(view)) },
    { name: "disagreement at the limit", expected: "ready 0, left out inflated", writer: [{ bullets: [wide] }, dispute, dispute], critic: strict },
    { name: "failed critic", expected: "review-failed", writer: [{ bullets: [honest] }], critic: () => new Error("The critic is down.") },
  ];
  const cases: OfflineTailoringReport["cases"] = [];
  for (const { name, expected, writer, critic } of scripts) {
    const events: TailorEvent[] = [];
    const client: JdFitModelClient = scriptedAgents(writer, critic).client;
    let outcome: string;
    let rounds: TailorResponse["rounds"] = [];
    try {
      const response = await runTailoring(fixtureRequest(fixture), { reads: fixtureReads(fixture), client, settings: resumeTailorSettings({}), clock: () => 0, onEvent: (event) => events.push(event) });
      outcome = `ready ${response.bullets.length}, left out ${response.left_out.map((item) => item.reason).join(", ") || "none"}`;
      rounds = response.rounds;
    } catch (error) {
      outcome = error instanceof ResumeTailorError ? error.code : String(error);
    }
    cases.push({ name, outcome, expected, rounds, events });
  }
  return { kind: "harness-check", status: cases.every((item) => item.outcome === item.expected) ? "pass" : "fail", cases };
}

export function renderOfflineTailoring(report: OfflineTailoringReport) {
  return `${[`Scripted tailoring (harness check, says nothing about quality): ${report.status.toUpperCase()}`, ...report.cases.map((item) => `- ${item.name}: ${item.outcome}, ${item.rounds.length} rounds${item.outcome === item.expected ? "" : ` (expected: ${item.expected})`}`)].join("\n")}\n`;
}
