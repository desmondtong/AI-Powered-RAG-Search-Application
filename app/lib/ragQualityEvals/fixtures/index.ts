import { parseRagEvalFixtures, type RagEvalFixture, type RagEvalFixtureInput } from "../fixtureSchema";
import { activeVsLatestFixture } from "./activeVsLatest";
import { distractorHeavyFixture } from "./distractorHeavy";
import { educationFixture } from "./education";
import { exactTermFixture } from "./exactTerm";
import { interviewFixtures } from "./interview";
import { investigationFixtures } from "./investigation";
import { missingEvidenceFixture } from "./missingEvidence";
import { paraphraseFixture } from "./paraphrase";
import { partialMatchFixture } from "./partialMatch";
import { promptInjectionFixture } from "./promptInjection";
import { scaleLibraryFixtures } from "./scaleLibrary";
import { strongMatchFixture } from "./strongMatch";
import { yearsFixture } from "./years";

/** Committed synthetic fixtures. All text is invented; see the eval README for the redaction policy. */
export const RAG_EVAL_FIXTURE_INPUTS: readonly RagEvalFixtureInput[] = [
  strongMatchFixture,
  partialMatchFixture,
  missingEvidenceFixture,
  promptInjectionFixture,
  distractorHeavyFixture,
  activeVsLatestFixture,
  exactTermFixture,
  paraphraseFixture,
  yearsFixture,
  educationFixture,
  ...scaleLibraryFixtures,
  ...investigationFixtures,
  ...interviewFixtures,
];

/** Validated fixtures, sorted by fixture ID. Throws a FixtureValidationError before any evaluation if one is invalid. */
export function loadRagEvalFixtures(): RagEvalFixture[] {
  return parseRagEvalFixtures(structuredClone([...RAG_EVAL_FIXTURE_INPUTS]));
}
